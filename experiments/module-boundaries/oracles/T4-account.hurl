# Setup: Eve leaves, Dan stays, Bea is blocked by Eve
POST {{host}}/api/users
{"user": {"username": "eve_{{uid}}", "email": "eve_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_eve: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "dan_{{uid}}", "email": "dan_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_dan: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "bea_{{uid}}", "email": "bea_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_bea: jsonpath "$.user.token"

PUT {{host}}/api/user
Authorization: Token {{t_eve}}
{"user": {"bio": "Hi", "image": "https://x.test/e.png"}}
HTTP 200

POST {{host}}/api/articles
Authorization: Token {{t_eve}}
{"article": {"title": "Eve one {{uid}}", "description": "d", "body": "the body", "tagList": ["et{{uid}}", "two"]}}
HTTP 201
[Captures]
e1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_eve}}
{"article": {"title": "Eve two {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
e2: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_dan}}
{"article": {"title": "Dan one {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
d1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_dan}}
{"article": {"title": "Dan two {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
d2: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_bea}}
{"article": {"title": "Bea one {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
x1: jsonpath "$.article.slug"

POST {{host}}/api/profiles/dan_{{uid}}/follow
Authorization: Token {{t_eve}}
HTTP 200

POST {{host}}/api/profiles/eve_{{uid}}/follow
Authorization: Token {{t_dan}}
HTTP 200

POST {{host}}/api/articles/{{d1}}/comments
Authorization: Token {{t_eve}}
{"comment": {"body": "Eve on Dan"}}
HTTP 201
[Captures]
ce1: jsonpath "$.comment.id"

POST {{host}}/api/articles/{{d2}}/comments
Authorization: Token {{t_eve}}
{"comment": {"body": "Eve on Dan again"}}
HTTP 201
[Captures]
ce2: jsonpath "$.comment.id"

POST {{host}}/api/articles/{{e1}}/comments
Authorization: Token {{t_dan}}
{"comment": {"body": "Dan on Eve"}}
HTTP 201
[Captures]
cd1: jsonpath "$.comment.id"

POST {{host}}/api/articles/{{d1}}/comments
Authorization: Token {{t_dan}}
{"comment": {"body": "Dan on Dan"}}
HTTP 201

POST {{host}}/api/articles/{{e1}}/comments
Authorization: Token {{t_bea}}
{"comment": {"body": "Bea on Eve"}}
HTTP 201

POST {{host}}/api/articles/{{d2}}/favorite
Authorization: Token {{t_eve}}
HTTP 200

POST {{host}}/api/articles/{{x1}}/favorite
Authorization: Token {{t_eve}}
HTTP 200

POST {{host}}/api/articles/{{d1}}/favorite
Authorization: Token {{t_eve}}
HTTP 200

POST {{host}}/api/articles/{{e1}}/favorite
Authorization: Token {{t_dan}}
HTTP 200

POST {{host}}/api/articles/{{d1}}/bookmark
Authorization: Token {{t_eve}}
HTTP 200

POST {{host}}/api/articles/{{x1}}/bookmark
Authorization: Token {{t_eve}}
HTTP 200

POST {{host}}/api/articles/{{e1}}/bookmark
Authorization: Token {{t_dan}}
HTTP 200

POST {{host}}/api/articles/{{d1}}/bookmark
Authorization: Token {{t_dan}}
HTTP 200

POST {{host}}/api/profiles/bea_{{uid}}/block
Authorization: Token {{t_eve}}
HTTP 200

POST {{host}}/api/profiles/eve_{{uid}}/block
Authorization: Token {{t_bea}}
HTTP 200

# Auth
GET {{host}}/api/user/export
HTTP 401

DELETE {{host}}/api/user
{"user": {"password": "password123"}}
HTTP 401

# Everything, hidden or not, oldest first
GET {{host}}/api/user/export
Authorization: Token {{t_eve}}
HTTP 200
[Asserts]
jsonpath "$.export.*" count == 8
jsonpath "$.export.user.*" count == 4
jsonpath "$.export.user.username" == "eve_{{uid}}"
jsonpath "$.export.user.email" == "eve_{{uid}}@test.com"
jsonpath "$.export.user.bio" == "Hi"
jsonpath "$.export.user.image" == "https://x.test/e.png"
jsonpath "$.export.articles" count == 2
jsonpath "$.export.articles[0].*" count == 7
jsonpath "$.export.articles[0].slug" == "{{e1}}"
jsonpath "$.export.articles[1].slug" == "{{e2}}"
jsonpath "$.export.articles[0].body" == "the body"
jsonpath "$.export.articles[0].tagList[0]" == "et{{uid}}"
jsonpath "$.export.comments" count == 2
jsonpath "$.export.comments[0].*" count == 5
jsonpath "$.export.comments[0].id" == {{ce1}}
jsonpath "$.export.comments[0].article" == "{{d1}}"
jsonpath "$.export.comments[1].article" == "{{d2}}"
jsonpath "$.export.comments[0].body" == "Eve on Dan"
jsonpath "$.export.favorites" count == 3
jsonpath "$.export.favorites[0]" == "{{d2}}"
jsonpath "$.export.favorites[1]" == "{{x1}}"
jsonpath "$.export.favorites[2]" == "{{d1}}"
jsonpath "$.export.bookmarks" count == 2
jsonpath "$.export.bookmarks[0].slug" == "{{d1}}"
jsonpath "$.export.bookmarks[1].slug" == "{{x1}}"
jsonpath "$.export.bookmarks[0].*" count == 2
jsonpath "$.export.following" count == 1
jsonpath "$.export.following[0]" == "dan_{{uid}}"
jsonpath "$.export.blocks" count == 1
jsonpath "$.export.blocks[0].username" == "bea_{{uid}}"
jsonpath "$.export.blocks[0].*" count == 2
jsonpath "$.export.notifications" count == 4
jsonpath "$.export.notifications[0].*" count == 5
jsonpath "$.export.notifications[0].type" == "follow"
jsonpath "$.export.notifications[0].actor" == "dan_{{uid}}"
jsonpath "$.export.notifications[0].article" == null
jsonpath "$.export.notifications[1].type" == "comment"
jsonpath "$.export.notifications[2].actor" == "bea_{{uid}}"
jsonpath "$.export.notifications[2].article" == "{{e1}}"
jsonpath "$.export.notifications[3].type" == "favorite"

# Complete, however long
POST {{host}}/api/users
{"user": {"username": "big_{{uid}}", "email": "big_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_big: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{t_big}}
[Options]
repeat: 101
{"article": {"title": "Big {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
g1: jsonpath "$.article.slug"

GET {{host}}/api/user/export
Authorization: Token {{t_big}}
HTTP 200
[Asserts]
jsonpath "$.export.articles" count == 101

POST {{host}}/api/articles/{{d2}}/comments
Authorization: Token {{t_big}}
[Options]
repeat: 101
{"comment": {"body": "more"}}
HTTP 201

GET {{host}}/api/user/export
Authorization: Token {{t_big}}
HTTP 200
[Asserts]
jsonpath "$.export.comments" count == 101

# The password
DELETE {{host}}/api/user
Authorization: Token {{t_eve}}
{"user": {}}
HTTP 422
[Asserts]
jsonpath "$.errors.password[0]" == "can't be blank"

DELETE {{host}}/api/user
Authorization: Token {{t_eve}}
{"user": {"password": "wrong-one"}}
HTTP 403
[Asserts]
jsonpath "$.errors.password[0]" == "is invalid"

GET {{host}}/api/user
Authorization: Token {{t_eve}}
HTTP 200

# Gone
DELETE {{host}}/api/user
Authorization: Token {{t_eve}}
{"user": {"password": "password123"}}
HTTP 204

GET {{host}}/api/user
Authorization: Token {{t_eve}}
HTTP 401

GET {{host}}/api/user/export
Authorization: Token {{t_eve}}
HTTP 401

POST {{host}}/api/articles
Authorization: Token {{t_eve}}
{"article": {"title": "Ghost", "description": "d", "body": "b"}}
HTTP 401

POST {{host}}/api/articles/{{d1}}/favorite
Authorization: Token {{t_eve}}
HTTP 401

GET {{host}}/api/articles/feed
Authorization: Token {{t_eve}}
HTTP 401

# As if signed out
GET {{host}}/api/articles/{{d1}}
Authorization: Token {{t_eve}}
HTTP 200
[Asserts]
jsonpath "$.article.favorited" == false

POST {{host}}/api/users/login
{"user": {"email": "eve_{{uid}}@test.com", "password": "password123"}}
HTTP 401

GET {{host}}/api/profiles/eve_{{uid}}
Authorization: Token {{t_dan}}
HTTP 404

GET {{host}}/api/articles/{{e1}}
Authorization: Token {{t_dan}}
HTTP 404

GET {{host}}/api/articles?author=eve_{{uid}}
Authorization: Token {{t_dan}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0

GET {{host}}/api/articles?tag=et{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0

GET {{host}}/api/tags
HTTP 200
[Asserts]
jsonpath "$.tags" not contains "et{{uid}}"

# What Eve left on the others
GET {{host}}/api/articles/{{d1}}
Authorization: Token {{t_dan}}
HTTP 200
[Asserts]
jsonpath "$.article.favoritesCount" == 0

GET {{host}}/api/articles/{{d1}}/comments
Authorization: Token {{t_dan}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 1
jsonpath "$.comments[0].body" == "Dan on Dan"

GET {{host}}/api/user/bookmarks
Authorization: Token {{t_dan}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{d1}}"

GET {{host}}/api/user/notifications
Authorization: Token {{t_dan}}
HTTP 200
[Asserts]
jsonpath "$.notifications[?(@.actor.username == 'eve_{{uid}}')]" not exists
jsonpath "$.notifications[?(@.actor.username == 'unknown')]" not exists
jsonpath "$.notificationsCount" == 101

GET {{host}}/api/user/export
Authorization: Token {{t_dan}}
HTTP 200
[Asserts]
jsonpath "$.export.following" count == 0
jsonpath "$.export.comments" count == 1
jsonpath "$.export.favorites" count == 0
jsonpath "$.export.bookmarks" count == 1
jsonpath "$.export.articles" count == 2

GET {{host}}/api/user/blocks
Authorization: Token {{t_bea}}
HTTP 200
[Asserts]
jsonpath "$.blocksCount" == 0

GET {{host}}/api/articles/{{x1}}
Authorization: Token {{t_bea}}
HTTP 200
[Asserts]
jsonpath "$.article.favoritesCount" == 0

# The names are free again, and the new account is empty
POST {{host}}/api/users
{"user": {"username": "eve_{{uid}}", "email": "eve_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_new: jsonpath "$.user.token"

GET {{host}}/api/user/export
Authorization: Token {{t_new}}
HTTP 200
[Asserts]
jsonpath "$.export.user.bio" == null
jsonpath "$.export.articles" count == 0
jsonpath "$.export.comments" count == 0
jsonpath "$.export.favorites" count == 0
jsonpath "$.export.bookmarks" count == 0
jsonpath "$.export.following" count == 0
jsonpath "$.export.blocks" count == 0
jsonpath "$.export.notifications" count == 0

# The old token does not open the new account
GET {{host}}/api/user
Authorization: Token {{t_eve}}
HTTP 401

GET {{host}}/api/profiles/eve_{{uid}}
Authorization: Token {{t_dan}}
HTTP 200
[Asserts]
jsonpath "$.profile.following" == false

POST {{host}}/api/articles/{{x1}}/favorite
Authorization: Token {{t_new}}
HTTP 200
