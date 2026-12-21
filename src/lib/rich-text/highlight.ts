import bash from "highlight.js/lib/languages/bash";
import css from "highlight.js/lib/languages/css";
import graphql from "highlight.js/lib/languages/graphql";
import ini from "highlight.js/lib/languages/ini";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import php from "highlight.js/lib/languages/php";
import plaintext from "highlight.js/lib/languages/plaintext";
import python from "highlight.js/lib/languages/python";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";
import { createLowlight } from "lowlight";

/** What the editor offers for a code block; the value is stored on the node. */
export const CODE_LANGUAGES = [
  ["javascript", "JavaScript"],
  ["typescript", "TypeScript"],
  ["json", "JSON"],
  ["bash", "Shell"],
  ["xml", "HTML"],
  ["css", "CSS"],
  ["sql", "SQL"],
  ["graphql", "GraphQL"],
  ["php", "PHP"],
  ["python", "Python"],
  ["yaml", "YAML"],
  ["toml", "TOML"],
] as const;

/** Only these grammars are bundled. `toml` is an alias of `ini`. */
export const lowlight = createLowlight({
  bash,
  css,
  graphql,
  ini,
  javascript,
  json,
  php,
  plaintext,
  python,
  sql,
  typescript,
  xml,
  yaml,
});
