# JavaScript examples

```js
const base = 'http://localhost:3000/api/v1';

const today = await fetch(`${base}/quotes/today`).then((r) => r.json());
console.log(today.date, today.quote.text);

const search = await fetch(`${base}/quotes/search?q=stars`).then((r) => r.json());
console.log(search.data[0].snippet);

const issued = await fetch(`${base}/keys`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ name: 'browser-demo' }),
}).then((r) => r.json());

await fetch(`${base}/favorites`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'X-API-Key': issued.key,
  },
  body: JSON.stringify({ quoteId: today.quote.id }),
});
```
