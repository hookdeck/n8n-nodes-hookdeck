#!/usr/bin/env node
/**
 * Regenerate `nodes/Hookdeck/SourceTypes.ts` from Hookdeck's live OpenAPI schema.
 *
 * Both exports in that file are derived data — the ~180 platform source types
 * and the auth shape each one expects — and both go stale silently as Hookdeck
 * adds platform support. Silently is the problem: a missing type is a platform
 * the node cannot offer, and a wrong auth shape is a secret sent in a field the
 * API rejects at activation, which the user sees as an opaque 422.
 *
 * Usage:
 *   node scripts/generate-source-types.mjs            # rewrite the file
 *   node scripts/generate-source-types.mjs --check    # exit 1 if it is stale
 *   node scripts/generate-source-types.mjs --spec <path-or-url>
 *
 * `--check` is what CI runs. It is deliberately not part of the build: the spec
 * is a live third-party document, so a Hookdeck release would otherwise turn
 * every unrelated pull request red.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const TARGET = resolve(HERE, '../nodes/Hookdeck/SourceTypes.ts');
const DEFAULT_SPEC = 'https://api.hookdeck.com/2025-07-01/openapi';

/**
 * Display names to use instead of the spec's label.
 *
 * The label is the name Hookdeck's dashboard shows, published in the
 * `x-hookdeck-labels` map on `Source.type`. Fix a wrong name there, in Hookdeck's
 * source type definitions, so the dashboard, the docs and this node agree.
 * Only names that need to differ in a 180-entry dropdown belong here.
 */
const LABEL_OVERRIDES = {
	// The spec says "Webhook"; the dropdown needs to say it is the generic type.
	WEBHOOK: 'Webhook (Generic)',
	// The spec says "X". Alone in a 180-entry dropdown that is unrecognisable.
	TWITTER: 'X (Twitter)',
	// The spec says "Real-time", which n8n's scan rejects: option names must be
	// title case (node-param-display-name-miscased), and the scan ignores inline
	// eslint-disable comments.
	MILLICAST: 'Dolby OptiView Real-Time (Millicast)',
};

/**
 * Types the spec still lists that the node must not offer.
 *
 * HOOKDECK_OUTPOST was a hidden duplicate of MANAGED, labelled "Managed" like it,
 * that Hookdeck never finished. A source created with it got a token the API
 * never returned, and Hookdeck has retired the type (hookdeck/core#6587), so the
 * API now rejects it. Once the spec stops listing a type here the generator
 * fails, so the entry is removed rather than left to sit unused.
 */
const RETIRED_TYPES = new Set(['HOOKDECK_OUTPOST']);

/**
 * Types Hookdeck verifies with signing keys it fetches itself, once the source is
 * created with an `auth` object, even an empty one.
 *
 * The spec cannot say this. Their auth schema is an empty object, identical to
 * Docker Hub's or WordPress.com's, which Hookdeck does not verify at all. The
 * difference lives in Hookdeck's own source type definitions, as a verification
 * feature with no fields that its dashboard shows as an on/off toggle. A source
 * created without `auth` gets no verification and accepts anything sent to it.
 * That is what the node created for AWS SNS, while its refusal of a secret told
 * users Hookdeck verified the platform without one.
 */
const KEYLESS_VERIFICATION = new Set([
	// The signing certificate is fetched from the URL each message names.
	'AWS_SNS',
	// Keys come from ShipStation's published JWKS. This took a `public_key` until
	// October 2026; Hookdeck now strips one silently rather than rejecting it.
	'SHIPSTATION',
]);

/**
 * Resolve a `$ref`, or hand back an inline schema unchanged.
 *
 * The schema name is everything after `#/components/schemas/`, not the last
 * path segment. Hookdeck names schemas after display labels, and "Google
 * Pub/Sub" puts an unescaped slash in the ref: a last-segment lookup found
 * "SubAuth", which does not exist, and read Pub/Sub as taking no secret when it
 * requires two values. `~1` and `~0` are JSON Pointer escapes, honoured in case
 * the spec starts escaping properly.
 */
function deref(schemas, schema) {
	if (!schema) return undefined;
	if (schema.$ref) {
		const name = schema.$ref
			.replace(/^#\/components\/schemas\//, '')
			.replace(/~1/g, '/')
			.replace(/~0/g, '~');
		return schemas[name];
	}
	return schema;
}

/**
 * The field a single secret fills for a type whose spec offers several fields
 * and requires none of them.
 *
 * The spec cannot say which one is the secret. Hookdeck's own verification code
 * can, and each entry says what it found there.
 */
const PRIMARY_SECRET_FIELD = {
	// The HMAC key. `header_key` and `timestamp_header` name the headers Grafana
	// was configured to use, and default when unset.
	GRAFANA: 'webhook_secret_key',
	// A request passes if either key matches. `webhook_secret_key` checks the
	// primary signature header; `secondary_webhook_secret_key` is for rotation.
	ONSHAPE: 'webhook_secret_key',
};

/**
 * The fields a single secret could fill, or `none` when the auth schema names
 * nothing.
 *
 * Only the required fields count. Hookdeck adds optional fields beside a
 * platform's secret: a second key for rotation (Box, Onshape), a header name
 * override (Agentline, Lokalise), a verification mode (Buildkite). Counting them
 * made those types look as if they needed two values, so the node refused a
 * Webhook Secret it had been sending correctly. Optional fields stay reachable
 * through Source Config (JSON).
 */
/** Entries `fieldsShape` reached, so one that no type reaches can be reported. */
const usedPrimarySecretFields = new Set();

function fieldsShape(auth, type) {
	const fields = Object.keys(auth.properties ?? {}).sort();
	if (fields.length === 0) return { kind: 'none' };

	// A required name with no property behind it means the schema is malformed or
	// has moved; filtering it out could pass off an optional field as the secret.
	const unknown = (auth.required ?? []).filter((field) => !fields.includes(field));
	if (unknown.length > 0) {
		throw new Error(
			`${type} requires [${unknown.join(', ')}], which its auth schema does not define. Check the spec.`,
		);
	}

	const required = fields.filter((field) => auth.required?.includes(field));
	const primary = PRIMARY_SECRET_FIELD[type];
	if (primary) {
		usedPrimarySecretFields.add(type);
		// Like KEYLESS_VERIFICATION, the entry only holds while the spec still leaves
		// the choice open. Failing here makes the weekly drift check report it.
		if (required.length > 0 || !fields.includes(primary)) {
			throw new Error(
				`${type} is in PRIMARY_SECRET_FIELD as "${primary}", but the spec now gives it fields [${fields.join(
					', ',
				)}] with [${required.join(', ')}] required. Check how Hookdeck verifies it and update the list.`,
			);
		}
		return { kind: 'fields', fields: [primary] };
	}

	if (required.length > 0) return { kind: 'fields', fields: required };
	if (fields.length === 1) return { kind: 'fields', fields };
	throw new Error(
		`${type} offers fields [${fields.join(
			', ',
		)}] and requires none of them, so the node cannot tell which one a Webhook Secret fills. Check how Hookdeck verifies it and add a PRIMARY_SECRET_FIELD entry.`,
	);
}

/**
 * The scheme a type's own name selects, when it offers a choice that includes it.
 *
 * The node sends `auth_type` set to the source type itself with every platform
 * secret (see `buildSourceConfig`), so a choice of schemes only leaves the node
 * unable to answer when the type's own name is not one of the options. GitLab is
 * the case that forced this: it gained a Standard Webhooks scheme beside its own
 * `GITLAB` one, and reading that as a bare choice would have refused the secret
 * that `GITLAB` scheme takes in `api_key` — the request the node already sends.
 */
function ownScheme(schemas, config, type) {
	if (!config.properties.auth_type.enum?.includes(type)) return undefined;
	const auth = deref(schemas, config.properties.auth);
	return auth?.oneOf
		?.map((scheme) => deref(schemas, scheme))
		.find((scheme) => scheme?.['x-docs-type'] === type);
}

/**
 * How a source type expects verification to be set up, with the keyless
 * exceptions the spec cannot express applied on top.
 */
function authShapeFor(schemas, type) {
	const shape = specAuthShapeFor(schemas, type);
	if (!KEYLESS_VERIFICATION.has(type)) return shape;

	// The exception only holds while the spec agrees there is nothing to enter.
	// Failing here is what makes the weekly drift check report a stale entry,
	// rather than the node going on sending an empty `auth` to a type that now
	// wants something in it.
	if (shape?.kind !== 'none') {
		throw new Error(
			`${type} is in KEYLESS_VERIFICATION, but the spec now gives it ${
				shape ? `kind "${shape.kind}"` : 'no config schema'
			}. Check how Hookdeck verifies it and update the list.`,
		);
	}
	return { kind: 'keyless' };
}

const typeConfigCache = new WeakMap();

/**
 * A type's config schema, found through the `x-docs-type` each schema in
 * `SourceTypeConfig.oneOf` carries. The schema name can't be built from the
 * type: `PROPERTY-FINDER`'s is `SourceTypeConfigPROPERTYFINDER`, so building it
 * found nothing and Property Finder was offered as taking no secret, when the
 * spec requires `webhook_secret_key`.
 */
function typeConfigFor(schemas, type) {
	let configs = typeConfigCache.get(schemas);
	if (!configs) {
		configs = new Map();
		for (const ref of schemas.SourceTypeConfig?.oneOf ?? []) {
			const config = deref(schemas, ref);
			if (config?.['x-docs-type']) configs.set(config['x-docs-type'], config);
		}
		typeConfigCache.set(schemas, configs);
	}
	return configs.get(type);
}

/**
 * Work out from the spec alone how a source type expects its verification
 * secret to be supplied.
 *
 * Each outcome needs a different answer from the node: a single named field can
 * hold a supplied secret, several cannot, a choice of schemes cannot be
 * inferred, and some types have nowhere to put a secret at all.
 */
function specAuthShapeFor(schemas, type) {
	const config = typeConfigFor(schemas, type);
	// No config schema: an unknown or newer type. Left out of the map entirely so
	// the node falls back to the common field rather than asserting a shape.
	if (!config) return undefined;

	// An `auth_type` property means the type accepts a choice of schemes. Which
	// fields apply can only be known when one of those schemes is the type's own.
	if (config.properties?.auth_type) {
		const own = ownScheme(schemas, config, type);
		return own ? fieldsShape(own, type) : { kind: 'choice' };
	}

	const auth = deref(schemas, config.properties?.auth);
	if (!auth) return { kind: 'none' };
	if (auth.oneOf) return { kind: 'choice' };
	return fieldsShape(auth, type);
}

function labelFor(labels, type) {
	if (type in LABEL_OVERRIDES) return LABEL_OVERRIDES[type];

	const label = labels[type];
	if (label) return capitaliseLowercaseBrand(label);

	// Last resort for a type the spec gives no label.
	return type
		.toLowerCase()
		.split(/[_-]/)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}

/**
 * Upper-cases the first letter of a label that starts with a lower-case word,
 * so "beehiiv" becomes "Beehiiv" and "dbt Cloud" becomes "Dbt Cloud".
 *
 * This is wrong for the brand and done only to pass n8n's verification scan:
 * `n8n-nodes-base/node-param-display-name-miscased` requires every option name
 * to equal its title-cased form, and the scan ignores inline `eslint-disable`.
 * It even turns "n8n" into "N8n". A word containing a period ("incident.io",
 * "api.video") or starting with a digit ("100ms") is left alone, because
 * title-casing leaves it alone too. Remove this if n8n relaxes the rule for
 * brand names.
 */
function capitaliseLowercaseBrand(label) {
	const [first] = label.split(' ');
	if (!/^[a-z]/.test(first) || first.includes('.')) return label;
	return label.charAt(0).toUpperCase() + label.slice(1);
}

function render(options, authShapes) {
	const optionLines = options
		.map(({ name, value }) => `\t{ name: '${name.replace(/'/g, "\\'")}', value: '${value}' },`)
		.join('\n');

	const authLines = Object.entries(authShapes)
		.map(([type, shape]) => {
			const body =
				shape.kind === 'fields'
					? `{ kind: 'fields', fields: [${shape.fields.map((f) => `'${f}'`).join(', ')}] }`
					: `{ kind: '${shape.kind}' }`;
			return `\t'${type}': ${body},`;
		})
		.join('\n');

	return `import type { INodePropertyOptions } from 'n8n-workflow';

/**
 * Hookdeck source types for the Event Gateway, generated from the live OpenAPI
 * schema. Do not edit by hand — run \`npm run generate:source-types\`, which
 * reads \`Source.properties.type.enum\` and the \`SourceTypeConfig*\` schemas
 * from ${DEFAULT_SPEC}.
 *
 * Held as a constant rather than fetched at runtime: the spec is over 500KB and a
 * dropdown should not pay that cost every time it opens. \`npm run
 * check:source-types\` fails when this file no longer matches the spec.
 *
 * Choosing a platform type lets Hookdeck apply that platform's own signature
 * verification scheme, once the source carries what the scheme needs (see
 * \`SOURCE_TYPE_AUTH\`). \`WEBHOOK\` is the generic type, where the verification
 * method is configured explicitly.
 */
export const SOURCE_TYPE_OPTIONS: INodePropertyOptions[] = [
${optionLines}
];

/**
 * How each source type expects its verification secret to be supplied, read
 * from \`SourceTypeConfig*.properties.auth\` (following $refs, inline
 * definitions and \`oneOf\` alike).
 *
 * The cases are kept structurally distinct because they need different answers,
 * and an array alone cannot tell "takes no secret" apart from "several possible
 * schemes":
 *
 * - \`fields\`  — the required fields. One means a single supplied secret can be
 *   placed correctly; several means it cannot. Optional fields, such as a
 *   second key for rotation, are left out. A type offering a choice of
 *   schemes lands here when one of them is its own, because the node names the
 *   type as the \`auth_type\` and so selects that scheme.
 * - \`choice\`  — the type accepts a choice of schemes, none of them its own, so
 *   which fields apply cannot be inferred.
 * - \`keyless\` — Hookdeck verifies the type with keys it fetches itself, but
 *   only once the source is created with an \`auth\` object, so the node sends an
 *   empty one. The spec cannot tell these from \`none\`; the generator lists them.
 * - \`none\`    — there is nowhere to put a secret. Hookdeck either does not
 *   verify the type or manages its credential itself.
 *
 * Hookdeck drops a field it does not expect, so a secret in the wrong place
 * either fails a required-field check at activation or vanishes without a word.
 * Each case is answered explicitly rather than guessed at.
 */
export type SourceAuthShape =
	| { kind: 'fields'; fields: string[] }
	| { kind: 'choice' }
	| { kind: 'keyless' }
	| { kind: 'none' };

export const SOURCE_TYPE_AUTH: Record<string, SourceAuthShape> = {
${authLines}
};
`;
}

async function loadSpec(location) {
	if (/^https?:\/\//.test(location)) {
		const response = await fetch(location);
		if (!response.ok) {
			throw new Error(`Could not fetch the OpenAPI spec: HTTP ${response.status}`);
		}
		return await response.json();
	}
	return JSON.parse(await readFile(location, 'utf8'));
}

const args = process.argv.slice(2);
const check = args.includes('--check');
const specIndex = args.indexOf('--spec');
const specLocation = specIndex === -1 ? DEFAULT_SPEC : args[specIndex + 1];

const spec = await loadSpec(specLocation);
const schemas = spec.components?.schemas ?? {};
const specTypes = schemas.Source?.properties?.type?.enum;

if (!Array.isArray(specTypes) || specTypes.length === 0) {
	throw new Error('Source.properties.type.enum is missing from the spec — has the schema moved?');
}

const types = specTypes.filter((type) => !RETIRED_TYPES.has(type));

// Each type's label, keyed by type, published beside the enum on Source.type.
const labels = schemas.Source?.properties?.type?.['x-hookdeck-labels'];
if (!labels) {
	throw new Error(
		'Source.properties.type has no x-hookdeck-labels. The labels come from the spec, so this needs a Hookdeck API that publishes them.',
	);
}
const options = types
	.map((value) => ({ name: labelFor(labels, value), value }))
	// Sorted by display name, which is the order the dropdown shows.
	.sort((a, b) => a.name.localeCompare(b.name));

// Two types with one label are two entries the dropdown can't tell apart. Give
// one of them a LABEL_OVERRIDES entry.
const typesByLabel = new Map();
for (const { name, value } of options) {
	typesByLabel.set(name, [...(typesByLabel.get(name) ?? []), value]);
}
const sharedLabels = [...typesByLabel].filter(([, values]) => values.length > 1);
if (sharedLabels.length > 0) {
	throw new Error(
		`These Source types share a label, so the dropdown can't tell them apart: ${sharedLabels
			.map(([name, values]) => `"${name}" (${values.join(', ')})`)
			.join('; ')}. Give one of each a LABEL_OVERRIDES entry.`,
	);
}

const authShapes = {};
for (const type of [...types].sort()) {
	const shape = authShapeFor(schemas, type);
	if (shape) authShapes[type] = shape;
}

// An entry is only checked when its type's auth schema reaches fieldsShape. If the
// type is removed, loses its config schema or becomes a choice of schemes, the
// entry would sit unused without a word, so report it here instead.
const unusedPrimarySecretFields = Object.keys(PRIMARY_SECRET_FIELD).filter(
	(type) => !usedPrimarySecretFields.has(type),
);
if (unusedPrimarySecretFields.length > 0) {
	throw new Error(
		`PRIMARY_SECRET_FIELD has entries no Source type uses: ${unusedPrimarySecretFields.join(
			', ',
		)}. Check how Hookdeck verifies them now and update the list.`,
	);
}

// Last of the checks, so a hand-written test spec without the retired types
// still reaches the errors it is written for.
const goneRetiredTypes = [...RETIRED_TYPES].filter((type) => !specTypes.includes(type));
if (goneRetiredTypes.length > 0) {
	throw new Error(
		`RETIRED_TYPES has entries the spec no longer lists: ${goneRetiredTypes.join(
			', ',
		)}. Hookdeck has removed them, so delete them from the list.`,
	);
}

const generated = render(options, authShapes);
const current = await readFile(TARGET, 'utf8').catch(() => '');

if (check) {
	if (generated === current) {
		console.log(`✅ SourceTypes.ts matches the Hookdeck OpenAPI spec (${types.length} types)`);
		process.exit(0);
	}
	console.error('❌ SourceTypes.ts is out of date with the Hookdeck OpenAPI spec.');
	console.error('   Run `npm run generate:source-types` and commit the result.');
	process.exit(1);
}

if (generated === current) {
	console.log(`SourceTypes.ts already up to date (${types.length} types)`);
} else {
	await writeFile(TARGET, generated);
	console.log(`Wrote SourceTypes.ts (${types.length} types)`);
}
