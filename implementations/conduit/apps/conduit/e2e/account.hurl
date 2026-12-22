# Setup: Alice and Bob, and an article of each
POST {{host}}/api/users
{"user": {"username": "ac_{{uid}}", "email": "ac_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
alice: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "ac2_{{uid}}", "email": "ac2_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
bob: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{alice}}
{"article": {"title": "Alice {{uid}}", "description": "d", "body": "b", "tagList": ["ac{{uid}}"]}}
HTTP 201
[Captures]
alice_slug: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{bob}}
{"article": {"title": "Bob {{uid}}", "description": "d", "body": "b", "tagList": ["ac{{uid}}"]}}
HTTP 201
[Captures]
bob_slug: jsonpath "$.article.slug"

# Auth required
GET {{host}}/api/user/export
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

DELETE {{host}}/api/user
{"user": {"password": "password123"}}
HTTP 401

# What Alice has, some of it hidden by a block
POST {{host}}/api/articles/{{bob_slug}}/favorite
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/articles/{{bob_slug}}/bookmark
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/articles/{{bob_slug}}/comments
Authorization: Token {{alice}}
{"comment": {"body": "From Alice"}}
HTTP 201

POST {{host}}/api/articles/{{alice_slug}}/comments
Authorization: Token {{bob}}
{"comment": {"body": "From Bob"}}
HTTP 201

POST {{host}}/api/profiles/ac2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200

GET {{host}}/api/user/export
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 1
jsonpath "$.export.*" count == 8
jsonpath "$.export.user.*" count == 4
jsonpath "$.export.user.username" == "ac_{{uid}}"
jsonpath "$.export.user.email" == "ac_{{uid}}@test.com"
jsonpath "$.export.articles" count == 1
jsonpath "$.export.articles[0].*" count == 7
jsonpath "$.export.articles[0].slug" == "{{alice_slug}}"
jsonpath "$.export.articles[0].tagList[0]" == "ac{{uid}}"
jsonpath "$.export.comments" count == 1
jsonpath "$.export.comments[0].*" count == 5
jsonpath "$.export.comments[0].article" == "{{bob_slug}}"
jsonpath "$.export.favorites" count == 1
jsonpath "$.export.favorites[0]" == "{{bob_slug}}"
jsonpath "$.export.bookmarks" count == 1
jsonpath "$.export.bookmarks[0].slug" == "{{bob_slug}}"
jsonpath "$.export.following" count == 0
jsonpath "$.export.blocks" count == 1
jsonpath "$.export.blocks[0].username" == "ac2_{{uid}}"
jsonpath "$.export.notifications" count == 1
jsonpath "$.export.notifications[0].*" count == 5
jsonpath "$.export.notifications[0].type" == "comment"
jsonpath "$.export.notifications[0].read" == false
jsonpath "$.export.notifications[0].actor" == "ac2_{{uid}}"
jsonpath "$.export.notifications[0].article" == "{{alice_slug}}"

# Refused without the password, or with a wrong one
DELETE {{host}}/api/user
Authorization: Token {{alice}}
HTTP 422
[Asserts]
jsonpath "$.errors.password[0]" == "can't be blank"

DELETE {{host}}/api/user
Authorization: Token {{alice}}
{"user": {"password": ""}}
HTTP 422
[Asserts]
jsonpath "$.errors.password[0]" == "can't be blank"

DELETE {{host}}/api/user
Authorization: Token {{alice}}
{"user": {"password": "password124"}}
HTTP 403
[Asserts]
jsonpath "$.errors.password[0]" == "is invalid"

# Delete the account
DELETE {{host}}/api/user
Authorization: Token {{alice}}
{"user": {"password": "password123"}}
HTTP 204

# Its token signs nobody in
GET {{host}}/api/user
Authorization: Token {{alice}}
HTTP 401

GET {{host}}/api/user/export
Authorization: Token {{alice}}
HTTP 401

POST {{host}}/api/articles
Authorization: Token {{alice}}
{"article": {"title": "Ghost {{uid}}", "description": "d", "body": "b", "tagList": ["ac{{uid}}"]}}
HTTP 401

GET {{host}}/api/articles/{{bob_slug}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.article.favorited" == false
jsonpath "$.article.favoritesCount" == 0

# Nothing of Alice is left, and Bob keeps his article
GET {{host}}/api/profiles/ac_{{uid}}
HTTP 404

GET {{host}}/api/articles/{{alice_slug}}
HTTP 404

GET {{host}}/api/articles?tag=ac{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{bob_slug}}"

GET {{host}}/api/articles/{{bob_slug}}/comments
HTTP 200
[Asserts]
jsonpath "$.comments" count == 0

GET {{host}}/api/user/export
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.export.articles" count == 1
jsonpath "$.export.comments" count == 0
jsonpath "$.export.notifications" count == 0

# The same names again, for an empty account
POST {{host}}/api/users
{"user": {"username": "ac_{{uid}}", "email": "ac_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
again: jsonpath "$.user.token"

GET {{host}}/api/user
Authorization: Token {{alice}}
HTTP 401

GET {{host}}/api/user/export
Authorization: Token {{again}}
HTTP 200
[Asserts]
jsonpath "$.export.user.username" == "ac_{{uid}}"
jsonpath "$.export.articles" count == 0
jsonpath "$.export.comments" count == 0
jsonpath "$.export.favorites" count == 0
jsonpath "$.export.bookmarks" count == 0
jsonpath "$.export.following" count == 0
jsonpath "$.export.blocks" count == 0
jsonpath "$.export.notifications" count == 0
