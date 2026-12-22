# Setup: an author, a reader and three articles
POST {{host}}/api/users
{"user": {"username": "se_{{uid}}", "email": "se_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
token: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "se2_{{uid}}", "email": "se2_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
token2: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{token}}
{"article": {"title": "Alpha {{uid}}", "description": "d", "body": "Growing Tomatoes", "tagList": []}}
HTTP 201
[Captures]
slug1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{token}}
{"article": {"title": "Beta {{uid}}", "description": "d", "body": "Up 100% with a_b", "tagList": []}}
HTTP 201
[Captures]
slug2: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{token}}
{"article": {"title": "Gamma {{uid}}", "description": "d", "body": "Up 100 with axb", "tagList": []}}
HTTP 201
[Captures]
slug3: jsonpath "$.article.slug"

# The username, newest first, list item shape of GET /api/articles
GET {{host}}/api/search/articles?q=SE_{{uid}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 2
jsonpath "$.articlesCount" == 3
jsonpath "$.articles" count == 3
jsonpath "$.articles[0].slug" == "{{slug3}}"
jsonpath "$.articles[2].slug" == "{{slug1}}"
jsonpath "$.articles[0].*" count == 9
jsonpath "$.articles[0].body" not exists

# Two words in two places, inside longer words
GET {{host}}/api/search/articles?q=se_{{uid}}%20tomato
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{slug1}}"

# % and _ are ordinary characters
GET {{host}}/api/search/articles?q=se_{{uid}}%20100%25%20a_b
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{slug2}}"

# Popular: two points, one point, none
POST {{host}}/api/articles/{{slug1}}/favorite
Authorization: Token {{token2}}
HTTP 200

POST {{host}}/api/articles/{{slug1}}/comments
Authorization: Token {{token2}}
{"comment": {"body": "One"}}
HTTP 201

POST {{host}}/api/articles/{{slug2}}/comments
Authorization: Token {{token2}}
{"comment": {"body": "Two"}}
HTTP 201

GET {{host}}/api/search/articles?q=se_{{uid}}&sort=popular
Authorization: Token {{token2}}
HTTP 200
[Asserts]
jsonpath "$.articles[0].slug" == "{{slug1}}"
jsonpath "$.articles[0].favorited" == true
jsonpath "$.articles[1].slug" == "{{slug2}}"
jsonpath "$.articles[2].slug" == "{{slug3}}"

# Pagination
GET {{host}}/api/search/articles?q=se_{{uid}}&sort=popular&limit=1&offset=1
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 3
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{slug2}}"

# No match
GET {{host}}/api/search/articles?q=se_{{uid}}%20nowhere
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

# Unknown order
GET {{host}}/api/search/articles?sort=oldest
HTTP 422
[Asserts]
jsonpath "$.errors.sort[0]" == "is invalid"
