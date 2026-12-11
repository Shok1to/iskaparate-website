# Translations

[← Wiki home](README.md)

Pages are written in English. When a visitor picks **Filipino**, `site.js` looks up each piece of
text in `assets/js/i18n-fil.js` and swaps it. It also translates text added later by scripts.

## Adding a translation

The key is the English text exactly as it appears on the page, with extra spaces collapsed.

```js
add([['Keep shopping', 'Magpatuloy sa pamimili']]);
```

| Kind of text | Key |
|---|---|
| Plain text | `'Keep shopping'` |
| A sentence containing links or bold text | starts with `<>`, followed by the inner HTML |
| Placeholder, `aria-label` or `title` | may start with `@` |
| Text with names, prices or numbers | a pattern: a regular expression and its replacement |

Inside patterns, `T(text)` translates a fragment, `D(text)` translates dates and times, and
`NI(name)` and `KAY(name)` choose the right Filipino particle for a person or a shop.

If you change English wording, the old key stops matching and that text shows in English.
Update the key at the same time.

## Finding missing text

Switch the page to Filipino, then run this in the browser console. It lists text with no entry.

```js
ISK.missingFil()
```

## Text that should not be translated

Add `translate="no"` to the element.

`demo.html` does not load the dictionary, so it is English only.
