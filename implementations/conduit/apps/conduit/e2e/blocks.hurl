# Setup: Alice and Bob, one article each
POST {{host}}/api/users
{"user": {"username": "bla_{{uid}}", "email": "bla_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
alice: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "blb_{{uid}}", "email": "blb_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
bob: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{alice}}
{"article": {"title": "Hers {{uid}}", "description": "d", "body": "b", "tagList": ["bl_{{uid}}"]}}
HTTP 201
[Captures]
hers: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{bob}}
{"article": {"title": "His {{uid}}", "description": "d", "body": "b", "tagList": ["bl_{{uid}}"]}}
HTTP 201
[Captures]
his: jsonpath "$.article.slug"

# Auth required
POST {{host}}/api/profiles/blb_{{uid}}/block
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

DELETE {{host}}/api/profiles/blb_{{uid}}/block
HTTP 401

GET {{host}}/api/user/blocks
HTTP 401

# Unknown user, and oneself
POST {{host}}/api/profiles/no-such-user-{{uid}}/block
Authorization: Token {{alice}}
HTTP 404

DELETE {{host}}/api/profiles/no-such-user-{{uid}}/block
Authorization: Token {{alice}}
HTTP 404

POST {{host}}/api/profiles/bla_{{uid}}/block
Authorization: Token {{alice}}
HTTP 422
[Asserts]
jsonpath "$.errors.username[0]" == "can't be yourself"

# Empty list
GET {{host}}/api/user/blocks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 2
jsonpath "$.blocks" count == 0
jsonpath "$.blocksCount" == 0

# Before the block: they follow each other, Bob comments and favorites, Alice bookmarks
POST {{host}}/api/profiles/blb_{{uid}}/follow
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/profiles/bla_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 200

POST {{host}}/api/articles/{{hers}}/favorite
Authorization: Token {{bob}}
HTTP 200

POST {{host}}/api/articles/{{hers}}/comments
Authorization: Token {{bob}}
{"comment": {"body": "Hello"}}
HTTP 201
[Captures]
comment: jsonpath "$.comment.id"

POST {{host}}/api/articles/{{his}}/bookmark
Authorization: Token {{alice}}
HTTP 200

# Alice blocks Bob, twice
POST {{host}}/api/profiles/blb_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200
[Captures]
created: jsonpath "$.block.createdAt"
[Asserts]
jsonpath "$.block.*" count == 2
jsonpath "$.block.username" == "blb_{{uid}}"
jsonpath "$.block.createdAt" matches "^\\d{4}-\\d{2}-\\d{2}T.*Z$"

POST {{host}}/api/profiles/blb_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.block.createdAt" == "{{created}}"

GET {{host}}/api/user/blocks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.blocks" count == 1
jsonpath "$.blocks[0].*" count == 2
jsonpath "$.blocks[0].username" == "blb_{{uid}}"
jsonpath "$.blocks[0].createdAt" == "{{created}}"
jsonpath "$.blocksCount" == 1

# Bob is refused
POST {{host}}/api/profiles/bla_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 403
[Asserts]
jsonpath "$.errors.profile[0]" == "forbidden"

POST {{host}}/api/articles/{{hers}}/comments
Authorization: Token {{bob}}
{"comment": {"body": "Again"}}
HTTP 403
[Asserts]
jsonpath "$.errors.article[0]" == "forbidden"

POST {{host}}/api/articles/{{hers}}/favorite
Authorization: Token {{bob}}
HTTP 403
[Asserts]
jsonpath "$.errors.article[0]" == "forbidden"

# Bob still reads; the follows ended
GET {{host}}/api/articles/{{hers}}
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.article.*" count == 10
jsonpath "$.article.favorited" == true
jsonpath "$.article.author.following" == false

# Alice no longer sees what Bob writes
GET {{host}}/api/articles?tag=bl_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{hers}}"

GET {{host}}/api/articles?author=blb_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0

GET {{host}}/api/search/articles?q={{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{hers}}"

GET {{host}}/api/user/bookmarks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

GET {{host}}/api/articles/{{hers}}/comments
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 0

GET {{host}}/api/user/notifications
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.notifications" count == 0
jsonpath "$.notificationsCount" == 0
jsonpath "$.unreadCount" == 0

# But his profile and his article still open
GET {{host}}/api/profiles/blb_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.profile.*" count == 4
jsonpath "$.profile.following" == false

GET {{host}}/api/articles/{{his}}
Authorization: Token {{alice}}
HTTP 200

# Nothing changes for the others
GET {{host}}/api/articles?tag=bl_{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2

GET {{host}}/api/articles/{{hers}}/comments
HTTP 200
[Asserts]
jsonpath "$.comments" count == 1

# Unblocking, twice, brings everything back but the follows
DELETE {{host}}/api/profiles/blb_{{uid}}/block
Authorization: Token {{alice}}
HTTP 204

DELETE {{host}}/api/profiles/blb_{{uid}}/block
Authorization: Token {{alice}}
HTTP 204

GET {{host}}/api/articles?tag=bl_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2

GET {{host}}/api/user/bookmarks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1

GET {{host}}/api/articles/{{hers}}/comments
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 1

GET {{host}}/api/user/notifications
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 2
jsonpath "$.notifications[0].type" == "comment"
jsonpath "$.notifications[1].type" == "favorite"

GET {{host}}/api/profiles/blb_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.profile.following" == false

# A blocked user still unfavorites, unfollows and deletes their comments
POST {{host}}/api/profiles/blb_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200

DELETE {{host}}/api/articles/{{hers}}/favorite
Authorization: Token {{bob}}
HTTP 200

DELETE {{host}}/api/profiles/bla_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 200

DELETE {{host}}/api/articles/{{hers}}/comments/{{comment}}
Authorization: Token {{bob}}
HTTP 204
