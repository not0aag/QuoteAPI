# curl examples

```bash
# Random quote
curl -s http://localhost:3000/api/v1/quotes/random

# Quote of the day
curl -s http://localhost:3000/api/v1/quotes/today

# Search
curl -s 'http://localhost:3000/api/v1/quotes/search?q=imagination'

# Filter
curl -s 'http://localhost:3000/api/v1/quotes?tag=wisdom,courage&tagMode=and&maxLength=120'

# Issue a key
curl -s -X POST http://localhost:3000/api/v1/keys \
  -H 'content-type: application/json' \
  -d '{"name":"curl-demo"}'

# Create a quote with the admin key from data/demo-keys.local.json
curl -s -X POST http://localhost:3000/api/v1/quotes \
  -H 'content-type: application/json' \
  -H "X-API-Key: $QUOTEAPI_ADMIN_KEY" \
  -d '{"text":"Stay hungry for the next good sentence.","author":"QuoteAPI","category":"motivation","tags":["motivation"]}'
```
