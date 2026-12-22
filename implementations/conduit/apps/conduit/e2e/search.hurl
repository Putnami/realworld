# Setup: an author, a reader and three articles
POST {{host}}/api/users
{"user": {"username": "Sr_{{uid}}", "email": "sr_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
token: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "sr2_{{uid}}", "email": "sr2_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
token2: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{token}}
{"article": {"title": "Sailing key{{uid}}", "description": "d", "body": "Across the OCEAN", "tagList": []}}
HTTP 201
[Captures]
slug1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{token}}
{"article": {"title": "Walking key{{uid}}", "description": "d", "body": "100% on_foot", "tagList": []}}
HTTP 201
[Captures]
slug2: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{token}}
{"article": {"title": "Flying key{{uid}}", "description": "d", "body": "Above the clouds", "tagList": []}}
HTTP 201
[Captures]
slug3: jsonpath "$.article.slug"

# Popularity: two comments on the first, one favorite on the second
POST {{host}}/api/articles/{{slug1}}/comments
Authorization: Token {{token2}}
{"comment": {"body": "One"}}
HTTP 201

POST {{host}}/api/articles/{{slug1}}/comments
Authorization: Token {{token2}}
{"comment": {"body": "Two"}}
HTTP 201

POST {{host}}/api/articles/{{slug2}}/favorite
Authorization: Token {{token2}}
HTTP 200

# Newest first by default, list item shape of GET /api/articles
GET {{host}}/api/search/articles
[QueryStringParams]
q: key{{uid}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 2
jsonpath "$.articlesCount" == 3
jsonpath "$.articles" count == 3
jsonpath "$.articles[0].slug" == "{{slug3}}"
jsonpath "$.articles[1].slug" == "{{slug2}}"
jsonpath "$.articles[2].slug" == "{{slug1}}"
jsonpath "$.articles[0].*" count == 9
jsonpath "$.articles[0].body" not exists

# Popular first, seen by the reader
GET {{host}}/api/search/articles
Authorization: Token {{token2}}
[QueryStringParams]
q: key{{uid}}
sort: popular
HTTP 200
[Asserts]
jsonpath "$.articles[0].slug" == "{{slug1}}"
jsonpath "$.articles[1].slug" == "{{slug2}}"
jsonpath "$.articles[1].favorited" == true
jsonpath "$.articles[2].slug" == "{{slug3}}"

# Words in the title, the body and the username, whatever the case
GET {{host}}/api/search/articles
[QueryStringParams]
q: SR_{{uid}} ocean sail
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{slug1}}"

# % and _ are ordinary characters
GET {{host}}/api/search/articles
[QueryStringParams]
q: key{{uid}} 0% n_f
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{slug2}}"

GET {{host}}/api/search/articles
[QueryStringParams]
q: key{{uid}} s%g
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

# Pagination
GET {{host}}/api/search/articles
[QueryStringParams]
q: key{{uid}}
limit: 1
offset: 1
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 3
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{slug2}}"

# A blank text matches every article
GET {{host}}/api/search/articles?q=&limit=1
HTTP 200
[Asserts]
jsonpath "$.articlesCount" >= 3
jsonpath "$.articles" count == 1

# Unknown sort
GET {{host}}/api/search/articles?sort=oldest
HTTP 422
[Asserts]
jsonpath "$.errors.sort[0]" == "is invalid"
