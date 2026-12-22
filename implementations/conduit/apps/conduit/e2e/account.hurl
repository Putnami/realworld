# Setup: Alice and Bob, with an article each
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
{"article": {"title": "Alice {{uid}}", "description": "d", "body": "b", "tagList": ["z{{uid}}", "a{{uid}}"]}}
HTTP 201
[Captures]
byalice: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{bob}}
{"article": {"title": "Bob {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
bybob: jsonpath "$.article.slug"

# Auth required
GET {{host}}/api/user/export
HTTP 401

DELETE {{host}}/api/user
{"user": {"password": "password123"}}
HTTP 401

# Alice reacts to Bob's article, Bob to hers
POST {{host}}/api/articles/{{bybob}}/comments
Authorization: Token {{alice}}
{"comment": {"body": "From Alice"}}
HTTP 201

POST {{host}}/api/articles/{{bybob}}/favorite
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/articles/{{bybob}}/bookmark
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/articles/{{byalice}}/comments
Authorization: Token {{bob}}
{"comment": {"body": "From Bob"}}
HTTP 201

POST {{host}}/api/articles/{{byalice}}/bookmark
Authorization: Token {{bob}}
HTTP 200

POST {{host}}/api/profiles/ac_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 200

# The export has everything, also what the block hides; the block ended the follow and its notification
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
jsonpath "$.export.articles[0].slug" == "{{byalice}}"
jsonpath "$.export.articles[0].body" == "b"
jsonpath "$.export.articles[0].tagList[0]" == "z{{uid}}"
jsonpath "$.export.articles[0].tagList[1]" == "a{{uid}}"
jsonpath "$.export.comments" count == 1
jsonpath "$.export.comments[0].*" count == 5
jsonpath "$.export.comments[0].article" == "{{bybob}}"
jsonpath "$.export.comments[0].body" == "From Alice"
jsonpath "$.export.favorites" count == 1
jsonpath "$.export.favorites[0]" == "{{bybob}}"
jsonpath "$.export.bookmarks" count == 1
jsonpath "$.export.bookmarks[0].*" count == 2
jsonpath "$.export.bookmarks[0].slug" == "{{bybob}}"
jsonpath "$.export.following" count == 0
jsonpath "$.export.blocks" count == 1
jsonpath "$.export.blocks[0].*" count == 2
jsonpath "$.export.blocks[0].username" == "ac2_{{uid}}"
jsonpath "$.export.notifications" count == 1
jsonpath "$.export.notifications[0].*" count == 5
jsonpath "$.export.notifications[0].type" == "comment"
jsonpath "$.export.notifications[0].read" == false
jsonpath "$.export.notifications[0].actor" == "ac2_{{uid}}"
jsonpath "$.export.notifications[0].article" == "{{byalice}}"

# Refusals
DELETE {{host}}/api/user
Authorization: Token {{alice}}
{"user": {}}
HTTP 422
[Asserts]
jsonpath "$.errors.password[0]" == "can't be blank"

DELETE {{host}}/api/user
Authorization: Token {{alice}}
{"user": {"password": "wrong-one"}}
HTTP 403
[Asserts]
jsonpath "$.errors.password[0]" == "is invalid"

# Alice leaves
DELETE {{host}}/api/user
Authorization: Token {{alice}}
{"user": {"password": "password123"}}
HTTP 204

# Her token signs nobody in
GET {{host}}/api/user
Authorization: Token {{alice}}
HTTP 401

POST {{host}}/api/articles
Authorization: Token {{alice}}
{"article": {"title": "Ghost {{uid}}", "description": "d", "body": "b"}}
HTTP 401

GET {{host}}/api/articles/{{bybob}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.article.favorited" == false
jsonpath "$.article.favoritesCount" == 0

# Nothing of her is left
GET {{host}}/api/profiles/ac_{{uid}}
HTTP 404

GET {{host}}/api/articles/{{byalice}}
HTTP 404

GET {{host}}/api/articles/{{bybob}}/comments
HTTP 200
[Asserts]
jsonpath "$.comments" count == 0

GET {{host}}/api/user/export
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.export.articles" count == 1
jsonpath "$.export.comments" count == 0
jsonpath "$.export.bookmarks" count == 0
jsonpath "$.export.notifications" count == 0

# Her username and email are free again, for an account that starts empty
POST {{host}}/api/users
{"user": {"username": "ac_{{uid}}", "email": "ac_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
alice2: jsonpath "$.user.token"

GET {{host}}/api/user/export
Authorization: Token {{alice2}}
HTTP 200
[Asserts]
jsonpath "$.export.articles" count == 0
jsonpath "$.export.comments" count == 0
jsonpath "$.export.favorites" count == 0
jsonpath "$.export.bookmarks" count == 0
jsonpath "$.export.blocks" count == 0
jsonpath "$.export.notifications" count == 0
