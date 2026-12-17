# Setup: two users and one article
POST {{host}}/api/users
{"user": {"username": "bm_{{uid}}", "email": "bm_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
token: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "bm2_{{uid}}", "email": "bm2_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
token2: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{token2}}
{"article": {"title": "Bookmark One {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
slug1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{token2}}
{"article": {"title": "Bookmark Two {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
slug2: jsonpath "$.article.slug"

# Auth required
POST {{host}}/api/articles/{{slug1}}/bookmark
HTTP 401

GET {{host}}/api/user/bookmarks
HTTP 401

DELETE {{host}}/api/articles/{{slug1}}/bookmark
HTTP 401

# Unknown slug
POST {{host}}/api/articles/no-such-article-{{uid}}/bookmark
Authorization: Token {{token}}
HTTP 404

DELETE {{host}}/api/articles/no-such-article-{{uid}}/bookmark
Authorization: Token {{token}}
HTTP 404

# Empty list
GET {{host}}/api/user/bookmarks
Authorization: Token {{token}}
HTTP 200
[Asserts]
jsonpath "$.articles" count == 0
jsonpath "$.articlesCount" == 0

# Bookmark the first article, then the second
POST {{host}}/api/articles/{{slug1}}/bookmark
Authorization: Token {{token}}
HTTP 200
[Captures]
first_created: jsonpath "$.bookmark.createdAt"
[Asserts]
jsonpath "$.bookmark.slug" == "{{slug1}}"
jsonpath "$.bookmark.createdAt" matches "^\\d{4}-\\d{2}-\\d{2}T"
jsonpath "$.bookmark.*" count == 2

# Idempotent: the same bookmark, its first createdAt
POST {{host}}/api/articles/{{slug1}}/bookmark
Authorization: Token {{token}}
HTTP 200
[Asserts]
jsonpath "$.bookmark.createdAt" == "{{first_created}}"

POST {{host}}/api/articles/{{slug2}}/bookmark
Authorization: Token {{token}}
HTTP 200

# Newest bookmark first, list item shape of GET /api/articles
GET {{host}}/api/user/bookmarks
Authorization: Token {{token}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 2
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{slug2}}"
jsonpath "$.articles[1].slug" == "{{slug1}}"
jsonpath "$.articles[0].*" count == 9
jsonpath "$.articles[0].body" not exists
jsonpath "$.articles[0].author.username" == "bm2_{{uid}}"

# Pagination
GET {{host}}/api/user/bookmarks?limit=1&offset=1
Authorization: Token {{token}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{slug1}}"

# The article object is unchanged
GET {{host}}/api/articles/{{slug1}}
Authorization: Token {{token}}
HTTP 200
[Asserts]
jsonpath "$.article.*" count == 10
jsonpath "$.article.bookmarked" not exists

# Bookmarks are private
GET {{host}}/api/user/bookmarks
Authorization: Token {{token2}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0

# Remove one, twice
DELETE {{host}}/api/articles/{{slug1}}/bookmark
Authorization: Token {{token}}
HTTP 204

DELETE {{host}}/api/articles/{{slug1}}/bookmark
Authorization: Token {{token}}
HTTP 204

GET {{host}}/api/user/bookmarks
Authorization: Token {{token}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{slug2}}"

# Deleting the article removes its bookmarks
DELETE {{host}}/api/articles/{{slug2}}
Authorization: Token {{token2}}
HTTP 204

GET {{host}}/api/user/bookmarks
Authorization: Token {{token}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0
