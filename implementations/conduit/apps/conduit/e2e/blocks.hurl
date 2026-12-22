# Setup: Alice, Bob, Carol, and an article of each
POST {{host}}/api/users
{"user": {"username": "bl_{{uid}}", "email": "bl_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
alice: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "bl2_{{uid}}", "email": "bl2_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
bob: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "bl3_{{uid}}", "email": "bl3_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
carol: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{alice}}
{"article": {"title": "Alice {{uid}}", "description": "d", "body": "b", "tagList": ["bl{{uid}}"]}}
HTTP 201
[Captures]
alice_slug: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{bob}}
{"article": {"title": "Bob {{uid}}", "description": "d", "body": "b", "tagList": ["bl{{uid}}"]}}
HTTP 201
[Captures]
bob_slug: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{carol}}
{"article": {"title": "Carol {{uid}}", "description": "d", "body": "b", "tagList": ["bl{{uid}}"]}}
HTTP 201
[Captures]
carol_slug: jsonpath "$.article.slug"

# Auth required
POST {{host}}/api/profiles/bl2_{{uid}}/block
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

DELETE {{host}}/api/profiles/bl2_{{uid}}/block
HTTP 401

GET {{host}}/api/user/blocks
HTTP 401

# Unknown username, oneself
POST {{host}}/api/profiles/unknown_{{uid}}/block
Authorization: Token {{alice}}
HTTP 404

DELETE {{host}}/api/profiles/unknown_{{uid}}/block
Authorization: Token {{alice}}
HTTP 404

POST {{host}}/api/profiles/bl_{{uid}}/block
Authorization: Token {{alice}}
HTTP 422
[Asserts]
jsonpath "$.errors.username[0]" == "can't be yourself"

# Before the block: follows both ways, a favorite, comments and a bookmark
POST {{host}}/api/profiles/bl_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 200

POST {{host}}/api/profiles/bl2_{{uid}}/follow
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/articles/{{alice_slug}}/favorite
Authorization: Token {{bob}}
HTTP 200

POST {{host}}/api/articles/{{alice_slug}}/comments
Authorization: Token {{bob}}
{"comment": {"body": "From Bob"}}
HTTP 201
[Captures]
comment_id: jsonpath "$.comment.id"

POST {{host}}/api/articles/{{carol_slug}}/comments
Authorization: Token {{bob}}
{"comment": {"body": "From Bob"}}
HTTP 201

POST {{host}}/api/articles/{{bob_slug}}/bookmark
Authorization: Token {{alice}}
HTTP 200

# Block, twice
POST {{host}}/api/profiles/bl2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200
[Captures]
blocked_at: jsonpath "$.block.createdAt"
[Asserts]
jsonpath "$.block.*" count == 2
jsonpath "$.block.username" == "bl2_{{uid}}"
jsonpath "$.block.createdAt" matches "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$"

POST {{host}}/api/profiles/bl2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.block.createdAt" == "{{blocked_at}}"

GET {{host}}/api/user/blocks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.blocksCount" == 1
jsonpath "$.blocks" count == 1
jsonpath "$.blocks[0].username" == "bl2_{{uid}}"
jsonpath "$.blocks[0].createdAt" == "{{blocked_at}}"

# The follows ended; the profile still opens, with nothing new in it
GET {{host}}/api/profiles/bl2_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.profile.*" count == 4
jsonpath "$.profile.following" == false

GET {{host}}/api/profiles/bl_{{uid}}
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.profile.following" == false

# What Bob is refused
POST {{host}}/api/profiles/bl_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 403
[Asserts]
jsonpath "$.errors.profile[0]" == "forbidden"

POST {{host}}/api/articles/{{alice_slug}}/favorite
Authorization: Token {{bob}}
HTTP 403
[Asserts]
jsonpath "$.errors.article[0]" == "forbidden"

POST {{host}}/api/articles/{{alice_slug}}/comments
Authorization: Token {{bob}}
{"comment": {"body": "Again"}}
HTTP 403
[Asserts]
jsonpath "$.errors.article[0]" == "forbidden"

# What Alice no longer sees
GET {{host}}/api/articles?tag=bl{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles[0].slug" == "{{carol_slug}}"
jsonpath "$.articles[1].slug" == "{{alice_slug}}"

GET {{host}}/api/articles?author=bl2_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0

GET {{host}}/api/search/articles?q={{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2

GET {{host}}/api/user/bookmarks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0

GET {{host}}/api/articles/{{carol_slug}}/comments
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 0

GET {{host}}/api/user/notifications
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 0
jsonpath "$.unreadCount" == 0

GET {{host}}/api/articles/{{bob_slug}}
Authorization: Token {{alice}}
HTTP 200

# Nothing changes for the others
GET {{host}}/api/articles?tag=bl{{uid}}
Authorization: Token {{carol}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 3

GET {{host}}/api/articles/{{alice_slug}}/comments
HTTP 200
[Asserts]
jsonpath "$.comments" count == 1

# Bob keeps his favorite until he takes it back, and deletes his comment
GET {{host}}/api/articles/{{alice_slug}}
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.article.favorited" == true
jsonpath "$.article.favoritesCount" == 1

DELETE {{host}}/api/articles/{{alice_slug}}/favorite
Authorization: Token {{bob}}
HTTP 200

DELETE {{host}}/api/profiles/bl_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 200

DELETE {{host}}/api/articles/{{alice_slug}}/comments/{{comment_id}}
Authorization: Token {{bob}}
HTTP 204

# Unblock, twice
DELETE {{host}}/api/profiles/bl2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 204

DELETE {{host}}/api/profiles/bl2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 204

GET {{host}}/api/user/blocks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.blocksCount" == 0
jsonpath "$.blocks" count == 0

GET {{host}}/api/articles?tag=bl{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 3
jsonpath "$.articles[1].author.following" == false

GET {{host}}/api/articles/{{carol_slug}}/comments
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 1
