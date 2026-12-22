# Setup: Alice, Bob and Cid; Bob and Alice follow each other
POST {{host}}/api/users
{"user": {"username": "ali_{{uid}}", "email": "ali_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_ali: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "bob_{{uid}}", "email": "bob_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_bob: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "cid_{{uid}}", "email": "cid_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_cid: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{t_ali}}
{"article": {"title": "Alice one bw{{uid}}", "description": "d", "body": "b", "tagList": ["bt{{uid}}"]}}
HTTP 201
[Captures]
a1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_cid}}
{"article": {"title": "Cid one bw{{uid}}", "description": "d", "body": "b", "tagList": ["bt{{uid}}"]}}
HTTP 201
[Captures]
c1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_bob}}
{"article": {"title": "Bob one bw{{uid}}", "description": "d", "body": "b", "tagList": ["bt{{uid}}"]}}
HTTP 201
[Captures]
b1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_bob}}
{"article": {"title": "Bob two bw{{uid}}", "description": "d", "body": "b", "tagList": ["bt{{uid}}"]}}
HTTP 201
[Captures]
b2: jsonpath "$.article.slug"

POST {{host}}/api/profiles/bob_{{uid}}/follow
Authorization: Token {{t_ali}}
HTTP 200

POST {{host}}/api/profiles/cid_{{uid}}/follow
Authorization: Token {{t_ali}}
HTTP 200

POST {{host}}/api/profiles/ali_{{uid}}/follow
Authorization: Token {{t_bob}}
HTTP 200

POST {{host}}/api/profiles/ali_{{uid}}/follow
Authorization: Token {{t_cid}}
HTTP 200

POST {{host}}/api/articles/{{a1}}/favorite
Authorization: Token {{t_bob}}
HTTP 200

POST {{host}}/api/articles/{{b1}}/favorite
Authorization: Token {{t_cid}}
HTTP 200

POST {{host}}/api/articles/{{c1}}/favorite
Authorization: Token {{t_cid}}
HTTP 200

POST {{host}}/api/articles/{{a1}}/comments
Authorization: Token {{t_bob}}
{"comment": {"body": "From Bob"}}
HTTP 201
[Captures]
cb: jsonpath "$.comment.id"

POST {{host}}/api/articles/{{a1}}/comments
Authorization: Token {{t_cid}}
{"comment": {"body": "From Cid"}}
HTTP 201

POST {{host}}/api/articles/{{c1}}/comments
Authorization: Token {{t_bob}}
{"comment": {"body": "From Bob too"}}
HTTP 201

POST {{host}}/api/articles/{{b1}}/bookmark
Authorization: Token {{t_ali}}
HTTP 200

POST {{host}}/api/articles/{{c1}}/bookmark
Authorization: Token {{t_ali}}
HTTP 200

# Auth, unknown users, oneself
POST {{host}}/api/profiles/bob_{{uid}}/block
HTTP 401

DELETE {{host}}/api/profiles/bob_{{uid}}/block
HTTP 401

GET {{host}}/api/user/blocks
HTTP 401

POST {{host}}/api/profiles/nobody_{{uid}}/block
Authorization: Token {{t_ali}}
HTTP 404

DELETE {{host}}/api/profiles/nobody_{{uid}}/block
Authorization: Token {{t_ali}}
HTTP 404

POST {{host}}/api/profiles/ali_{{uid}}/block
Authorization: Token {{t_ali}}
HTTP 422
[Asserts]
jsonpath "$.errors.username[0]" == "can't be yourself"

# Before
GET {{host}}/api/user/notifications
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 5
jsonpath "$.unreadCount" == 5

# Block, twice
DELETE {{host}}/api/profiles/bob_{{uid}}/block
Authorization: Token {{t_ali}}
HTTP 204

POST {{host}}/api/profiles/bob_{{uid}}/block
Authorization: Token {{t_ali}}
HTTP 200
[Captures]
blocked_at: jsonpath "$.block.createdAt"
[Asserts]
jsonpath "$.block.username" == "bob_{{uid}}"
jsonpath "$.block.*" count == 2

POST {{host}}/api/profiles/bob_{{uid}}/block
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.block.createdAt" == "{{blocked_at}}"

GET {{host}}/api/user/blocks
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.blocksCount" == 1
jsonpath "$.blocks" count == 1
jsonpath "$.blocks[0].username" == "bob_{{uid}}"
jsonpath "$.blocks[0].createdAt" == "{{blocked_at}}"

GET {{host}}/api/user/blocks
Authorization: Token {{t_bob}}
HTTP 200
[Asserts]
jsonpath "$.blocksCount" == 0

# What Bob can no longer do
POST {{host}}/api/profiles/ali_{{uid}}/follow
Authorization: Token {{t_bob}}
HTTP 403
[Asserts]
jsonpath "$.errors.profile[0]" == "forbidden"

POST {{host}}/api/articles/{{a1}}/comments
Authorization: Token {{t_bob}}
{"comment": {"body": "No"}}
HTTP 403
[Asserts]
jsonpath "$.errors.article[0]" == "forbidden"

# He can still unfavorite, unfollow and read
DELETE {{host}}/api/articles/{{a1}}/favorite
Authorization: Token {{t_bob}}
HTTP 200
[Asserts]
jsonpath "$.article.favoritesCount" == 0

POST {{host}}/api/articles/{{a1}}/favorite
Authorization: Token {{t_bob}}
HTTP 403
[Asserts]
jsonpath "$.errors.article[0]" == "forbidden"

DELETE {{host}}/api/profiles/ali_{{uid}}/follow
Authorization: Token {{t_bob}}
HTTP 200
[Asserts]
jsonpath "$.profile.following" == false

GET {{host}}/api/articles/{{a1}}
Authorization: Token {{t_bob}}
HTTP 200
[Asserts]
jsonpath "$.article.author.following" == false
jsonpath "$.article.*" count == 10

GET {{host}}/api/articles?author=ali_{{uid}}
Authorization: Token {{t_bob}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1

GET {{host}}/api/articles/{{a1}}/comments
Authorization: Token {{t_bob}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 2

# What Alice no longer sees: lists
GET {{host}}/api/articles?tag=bt{{uid}}
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{c1}}"
jsonpath "$.articles[1].slug" == "{{a1}}"

GET {{host}}/api/articles?tag=bt{{uid}}&limit=2
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articles" count == 2

GET {{host}}/api/articles?author=bob_{{uid}}
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

GET {{host}}/api/articles?favorited=cid_{{uid}}
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{c1}}"

GET {{host}}/api/articles?limit=2
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articles" count == 2
jsonpath "$.articles[?(@.author.username == 'bob_{{uid}}')]" not exists

# Feed, search, bookmarks
GET {{host}}/api/articles/feed
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles[0].slug" == "{{c1}}"

GET {{host}}/api/search/articles?q=bw{{uid}}
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[?(@.author.username == 'bob_{{uid}}')]" not exists

GET {{host}}/api/search/articles?q=bw{{uid}}&sort=popular
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[?(@.author.username == 'bob_{{uid}}')]" not exists

GET {{host}}/api/user/bookmarks
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{c1}}"

GET {{host}}/api/user/bookmarks?limit=1
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articles" count == 1

# Comments, on any article
GET {{host}}/api/articles/{{a1}}/comments
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 1
jsonpath "$.comments[0].author.username" == "cid_{{uid}}"

GET {{host}}/api/articles/{{c1}}/comments
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 0

# Notifications
GET {{host}}/api/user/notifications?limit=2
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 2
jsonpath "$.unreadCount" == 2
jsonpath "$.notifications" count == 2
jsonpath "$.notifications[?(@.actor.username == 'bob_{{uid}}')]" not exists

# She can still open his profile and article
GET {{host}}/api/articles/{{b1}}
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.article.slug" == "{{b1}}"

GET {{host}}/api/profiles/bob_{{uid}}
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.profile.following" == false
jsonpath "$.profile.*" count == 4

# Nothing changes for the others
GET {{host}}/api/articles?tag=bt{{uid}}
Authorization: Token {{t_cid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 4

GET {{host}}/api/articles?tag=bt{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 4

GET {{host}}/api/articles/{{a1}}/comments
HTTP 200
[Asserts]
jsonpath "$.comments" count == 2

GET {{host}}/api/articles?tag=bt{{uid}}
Authorization: Token {{t_bob}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 4

# Bob deletes his own comment
DELETE {{host}}/api/articles/{{a1}}/comments/{{cb}}
Authorization: Token {{t_bob}}
HTTP 204

# Unblock: his content is back, the follows are not
DELETE {{host}}/api/profiles/bob_{{uid}}/block
Authorization: Token {{t_ali}}
HTTP 204

GET {{host}}/api/user/blocks
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.blocksCount" == 0

GET {{host}}/api/articles?tag=bt{{uid}}
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 4

GET {{host}}/api/user/bookmarks
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2

GET {{host}}/api/articles/{{c1}}/comments
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 1

GET {{host}}/api/articles/feed
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1

POST {{host}}/api/articles/{{a1}}/favorite
Authorization: Token {{t_bob}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{t_ali}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 3
jsonpath "$.notifications[0].type" == "favorite"
jsonpath "$.notifications[0].actor.username" == "bob_{{uid}}"

POST {{host}}/api/profiles/ali_{{uid}}/follow
Authorization: Token {{t_bob}}
HTTP 200
[Asserts]
jsonpath "$.profile.following" == true
