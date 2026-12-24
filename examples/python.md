# Python examples

```python
import requests

base = "http://localhost:3000/api/v1"

print(requests.get(f"{base}/quotes/random", timeout=10).json())
print(requests.get(f"{base}/quotes/search", params={"q": "hope"}, timeout=10).json()["data"][0]["snippet"])

key = requests.post(f"{base}/keys", json={"name": "python-demo"}, timeout=10).json()["key"]
quote_id = requests.get(f"{base}/quotes/today", timeout=10).json()["quote"]["id"]
print(requests.post(f"{base}/favorites", json={"quoteId": quote_id}, headers={"X-API-Key": key}, timeout=10).json())
```
