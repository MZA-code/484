import { i as setOnSetGetEnv, n as getEnv$1, t as createInvalidVariablesError } from "./runtime_DB3liTCS.mjs";
// node_modules/astro/dist/env/validators.js
function getEnvFieldType(options) {
	const optional = options.optional ? options.default !== void 0 ? false : true : false;
	let type;
	if (options.type === "enum") type = options.values.map((v) => `'${v}'`).join(" | ");
	else type = options.type;
	return `${type}${optional ? " | undefined" : ""}`;
}
var stringValidator = ({ max, min, length, url, includes, startsWith, endsWith }) => (input) => {
	if (typeof input !== "string") return {
		ok: false,
		errors: ["type"]
	};
	const errors = [];
	if (max !== void 0 && !(input.length <= max)) errors.push("max");
	if (min !== void 0 && !(input.length >= min)) errors.push("min");
	if (length !== void 0 && !(input.length === length)) errors.push("length");
	if (url !== void 0 && !URL.canParse(input)) errors.push("url");
	if (includes !== void 0 && !input.includes(includes)) errors.push("includes");
	if (startsWith !== void 0 && !input.startsWith(startsWith)) errors.push("startsWith");
	if (endsWith !== void 0 && !input.endsWith(endsWith)) errors.push("endsWith");
	if (errors.length > 0) return {
		ok: false,
		errors
	};
	return {
		ok: true,
		value: input
	};
};
var numberValidator = ({ gt, min, lt, max, int }) => (input) => {
	const num = Number.parseFloat(input ?? "");
	if (isNaN(num)) return {
		ok: false,
		errors: ["type"]
	};
	const errors = [];
	if (gt !== void 0 && !(num > gt)) errors.push("gt");
	if (min !== void 0 && !(num >= min)) errors.push("min");
	if (lt !== void 0 && !(num < lt)) errors.push("lt");
	if (max !== void 0 && !(num <= max)) errors.push("max");
	if (int !== void 0) {
		const isInt = Number.isInteger(num);
		if (!(int ? isInt : !isInt)) errors.push("int");
	}
	if (errors.length > 0) return {
		ok: false,
		errors
	};
	return {
		ok: true,
		value: num
	};
};
var booleanValidator = (input) => {
	const bool = input === "true" ? true : input === "false" ? false : void 0;
	if (typeof bool !== "boolean") return {
		ok: false,
		errors: ["type"]
	};
	return {
		ok: true,
		value: bool
	};
};
var enumValidator = ({ values }) => (input) => {
	if (!(typeof input === "string" ? values.includes(input) : false)) return {
		ok: false,
		errors: ["type"]
	};
	return {
		ok: true,
		value: input
	};
};
function selectValidator(options) {
	switch (options.type) {
		case "string": return stringValidator(options);
		case "number": return numberValidator(options);
		case "boolean": return booleanValidator;
		case "enum": return enumValidator(options);
	}
}
function validateEnvVariable(value, options) {
	const isOptional = options.optional || options.default !== void 0;
	if (isOptional && value === void 0) return {
		ok: true,
		value: options.default
	};
	if (!isOptional && value === void 0) return {
		ok: false,
		errors: ["missing"]
	};
	return selectValidator(options)(value);
}
// \0virtual:astro:env/internal
var schema = {
	"GIPHY_API_KEY": {
		"context": "server",
		"access": "secret",
		"optional": true,
		"type": "string"
	},
	"GIPHY_HOME_API_KEY": {
		"context": "server",
		"access": "secret",
		"optional": true,
		"type": "string"
	},
	"GIPHY_FINISH_API_KEY": {
		"context": "server",
		"access": "secret",
		"optional": true,
		"type": "string"
	},
	"GIPHY_SEARCH": {
		"context": "server",
		"access": "secret",
		"default": "false",
		"type": "string"
	},
	"GIPHY_OFFLINE": {
		"context": "server",
		"access": "secret",
		"default": "false",
		"type": "string"
	},
	"OG_CACHE_DIR": {
		"context": "server",
		"access": "secret",
		"default": "data/og",
		"type": "string"
	},
	"VOTE_HASH_SALT": {
		"context": "server",
		"access": "secret",
		"optional": true,
		"type": "string"
	},
	"VOTES_DB_FILE": {
		"context": "server",
		"access": "secret",
		"default": "data/votes.sqlite",
		"type": "string"
	},
	"GIF_REPORT_TOKEN": {
		"context": "server",
		"access": "secret",
		"optional": true,
		"type": "string"
	},
	"TRUST_PROXY": {
		"context": "server",
		"access": "secret",
		"default": "false",
		"type": "string"
	}
};
// \0astro:env/server
/** @returns {string} */
var getEnv = (key) => {
	return getEnv$1(key);
};
var getSecret = (key) => {
	return getEnv(key);
};
var _internalGetSecret = (key) => {
	const rawVariable = getEnv(key);
	const variable = rawVariable === "" ? void 0 : rawVariable;
	const options = schema[key];
	const result = validateEnvVariable(variable, options);
	if (result.ok) return result.value;
	const type = getEnvFieldType(options);
	throw createInvalidVariablesError(key, type, result);
};
setOnSetGetEnv(() => {
	GIPHY_API_KEY = _internalGetSecret("GIPHY_API_KEY");
	GIPHY_HOME_API_KEY = _internalGetSecret("GIPHY_HOME_API_KEY");
	GIPHY_FINISH_API_KEY = _internalGetSecret("GIPHY_FINISH_API_KEY");
	GIPHY_SEARCH = _internalGetSecret("GIPHY_SEARCH");
	GIPHY_OFFLINE = _internalGetSecret("GIPHY_OFFLINE");
	OG_CACHE_DIR = _internalGetSecret("OG_CACHE_DIR");
	VOTE_HASH_SALT = _internalGetSecret("VOTE_HASH_SALT");
	VOTES_DB_FILE = _internalGetSecret("VOTES_DB_FILE");
	GIF_REPORT_TOKEN = _internalGetSecret("GIF_REPORT_TOKEN");
	TRUST_PROXY = _internalGetSecret("TRUST_PROXY");
});
var GIPHY_API_KEY = _internalGetSecret("GIPHY_API_KEY");
var GIPHY_HOME_API_KEY = _internalGetSecret("GIPHY_HOME_API_KEY");
var GIPHY_FINISH_API_KEY = _internalGetSecret("GIPHY_FINISH_API_KEY");
var GIPHY_SEARCH = _internalGetSecret("GIPHY_SEARCH");
var GIPHY_OFFLINE = _internalGetSecret("GIPHY_OFFLINE");
var OG_CACHE_DIR = _internalGetSecret("OG_CACHE_DIR");
var VOTE_HASH_SALT = _internalGetSecret("VOTE_HASH_SALT");
var VOTES_DB_FILE = _internalGetSecret("VOTES_DB_FILE");
var GIF_REPORT_TOKEN = _internalGetSecret("GIF_REPORT_TOKEN");
var TRUST_PROXY = _internalGetSecret("TRUST_PROXY");
export { getSecret as t };
