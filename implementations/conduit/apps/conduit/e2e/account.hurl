# Setup: Alice and Bob, one article each
POST {{host}}/api/users
{"user": {"username": "aca_{{uid}}", "email": "aca_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
alice: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "acb_{{uid}}", "email": "acb_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
bob: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{alice}}
{"article": {"title": "Hers {{uid}}", "description": "d", "body": "b", "tagList": ["ac_{{uid}}"]}}
HTTP 201
[Captures]
hers: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{bob}}
{"article": {"title": "His {{uid}}", "description": "d", "body": "b", "tagList": ["ac_{{uid}}"]}}
HTTP 201
[Captures]
his: jsonpath "$.article.slug"

POST {{host}}/api/articles/{{his}}/comments
Authorization: Token {{alice}}
{"comment": {"body": "From Alice"}}
HTTP 201

POST {{host}}/api/articles/{{his}}/favorite
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/articles/{{his}}/bookmark
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/articles/{{hers}}/favorite
Authorization: Token {{bob}}
HTTP 200

# Auth required
GET {{host}}/api/user/export
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

DELETE {{host}}/api/user
{"user": {"password": "password123"}}
HTTP 401

# The export, also of what a block hides
POST {{host}}/api/profiles/acb_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200

GET {{host}}/api/user/export
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 1
jsonpath "$.export.*" count == 8
jsonpath "$.export.user.*" count == 4
jsonpath "$.export.user.username" == "aca_{{uid}}"
jsonpath "$.export.user.email" == "aca_{{uid}}@test.com"
jsonpath "$.export.user.bio" == null
jsonpath "$.export.user.image" == null
jsonpath "$.export.articles" count == 1
jsonpath "$.export.articles[0].*" count == 7
jsonpath "$.export.articles[0].slug" == {{hers}}
jsonpath "$.export.articles[0].body" == "b"
jsonpath "$.export.articles[0].tagList[0]" == "ac_{{uid}}"
jsonpath "$.export.comments" count == 1
jsonpath "$.export.comments[0].*" count == 5
jsonpath "$.export.comments[0].article" == {{his}}
jsonpath "$.export.favorites" count == 1
jsonpath "$.export.favorites[0]" == {{his}}
jsonpath "$.export.bookmarks" count == 1
jsonpath "$.export.bookmarks[0].*" count == 2
jsonpath "$.export.bookmarks[0].slug" == {{his}}
jsonpath "$.export.following" count == 0
jsonpath "$.export.blocks" count == 1
jsonpath "$.export.blocks[0].username" == "acb_{{uid}}"
jsonpath "$.export.notifications" count == 1
jsonpath "$.export.notifications[0].*" count == 5
jsonpath "$.export.notifications[0].type" == "favorite"
jsonpath "$.export.notifications[0].read" == false
jsonpath "$.export.notifications[0].actor" == "acb_{{uid}}"
jsonpath "$.export.notifications[0].article" == {{hers}}

# The password is required, and must be right
DELETE {{host}}/api/user
Authorization: Token {{alice}}
HTTP 422
[Asserts]
jsonpath "$.errors.password[0]" == "can't be blank"

DELETE {{host}}/api/user
Authorization: Token {{alice}}
{"user": {"password": "wrong-one"}}
HTTP 403
[Asserts]
jsonpath "$.errors.password[0]" == "is invalid"

DELETE {{host}}/api/user
Authorization: Token {{alice}}
{"user": {"password": "password123"}}
HTTP 204

# The token signs no one in
GET {{host}}/api/user
Authorization: Token {{alice}}
HTTP 401

GET {{host}}/api/articles/{{his}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.article.favorited" == false
jsonpath "$.article.favoritesCount" == 0

# Nothing is left
GET {{host}}/api/profiles/aca_{{uid}}
HTTP 404

GET {{host}}/api/articles/{{hers}}
HTTP 404

GET {{host}}/api/articles/{{his}}/comments
HTTP 200
[Asserts]
jsonpath "$.comments" count == 0

GET {{host}}/api/user/notifications
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 0

# The username and the email are free, and the new account is empty
POST {{host}}/api/users
{"user": {"username": "aca_{{uid}}", "email": "aca_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
again: jsonpath "$.user.token"

GET {{host}}/api/user/export
Authorization: Token {{again}}
HTTP 200
[Asserts]
jsonpath "$.export.articles" count == 0
jsonpath "$.export.comments" count == 0
jsonpath "$.export.favorites" count == 0
jsonpath "$.export.bookmarks" count == 0
jsonpath "$.export.following" count == 0
jsonpath "$.export.blocks" count == 0
jsonpath "$.export.notifications" count == 0
