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
{"article": {"title": "Harbor {{uid}}", "description": "d", "body": "Boats at 100% speed", "tagList": []}}
HTTP 201
[Captures]
slug1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{token}}
{"article": {"title": "Mountain {{uid}}", "description": "d", "body": "Snow at 1000 meters", "tagList": []}}
HTTP 201
[Captures]
slug2: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{token}}
{"article": {"title": "Desert {{uid}}", "description": "d", "body": "Sand", "tagList": []}}
HTTP 201
[Captures]
slug3: jsonpath "$.article.slug"

# Without a token: newest first, the list item shape of GET /api/articles
GET {{host}}/api/search/articles
[QueryStringParams]
q: {{uid}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 2
jsonpath "$.articlesCount" == 3
jsonpath "$.articles[0].slug" == "{{slug3}}"
jsonpath "$.articles[1].slug" == "{{slug2}}"
jsonpath "$.articles[2].slug" == "{{slug1}}"
jsonpath "$.articles[0].*" count == 9
jsonpath "$.articles[0].body" not exists

# Words in different places, in any case, inside longer ones
GET {{host}}/api/search/articles
[QueryStringParams]
q: ARBO oat SE_{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{slug1}}"

# The wildcards are ordinary characters
GET {{host}}/api/search/articles
[QueryStringParams]
q: {{uid}} 100%
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{slug1}}"

# No match
GET {{host}}/api/search/articles
[QueryStringParams]
q: {{uid}} no_such_word
HTTP 200
[Asserts]
jsonpath "$.articles" count == 0
jsonpath "$.articlesCount" == 0

# Popular: one favorite and one comment, then one comment, then none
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

GET {{host}}/api/search/articles
Authorization: Token {{token2}}
[QueryStringParams]
q: {{uid}}
sort: popular
HTTP 200
[Asserts]
jsonpath "$.articles[0].slug" == "{{slug1}}"
jsonpath "$.articles[0].favorited" == true
jsonpath "$.articles[1].slug" == "{{slug2}}"
jsonpath "$.articles[2].slug" == "{{slug3}}"

# Pagination counts every match
GET {{host}}/api/search/articles
[QueryStringParams]
q: {{uid}}
sort: popular
limit: 1
offset: 1
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 3
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{slug2}}"

# Unknown order
GET {{host}}/api/search/articles?sort=oldest
HTTP 422
[Asserts]
jsonpath "$.errors.sort[0]" == "is invalid"
