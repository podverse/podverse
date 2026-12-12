# Transcriptator css-what hold

Resolved. Transcriptator 1.1.5 depends on `parse5` and no longer depends on `node-html-parser`,
`css-select`, or `css-what`. Podverse takes `^1.1.5`. The publish gate passes an empty allowlist.

The former chain was `transcriptator@1.1.4` → `node-html-parser@6.1.13` → `css-select@5.2.2` →
`css-what@6.2.2` (npm sources `1252497`, `1252498`, `1252499`).

`apps/mobile` no longer gets `css-what` through Transcriptator. `react-native-svg` still depends
on `css-select` 5, which accepts `css-what` `^6.1.0` only. That chain stays off the server
publish gate. Do not force `css-what` 8 onto `css-select` 5 with an override.
