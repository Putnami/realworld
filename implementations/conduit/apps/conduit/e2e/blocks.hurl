# Setup: Alice, Bob and Carol, with an article each, which Alice bookmarks
POST {{host}}/api/users
{"user": {"username": "bk_{{uid}}", "email": "bk_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
alice: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "bk2_{{uid}}", "email": "bk2_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
bob: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "bk3_{{uid}}", "email": "bk3_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
carol: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{alice}}
{"article": {"title": "Alice {{uid}}", "description": "d", "body": "b", "tagList": ["bk{{uid}}"]}}
HTTP 201
[Captures]
byalice: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{carol}}
{"article": {"title": "Carol {{uid}}", "description": "d", "body": "b", "tagList": ["bk{{uid}}"]}}
HTTP 201
[Captures]
bycarol: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{bob}}
{"article": {"title": "Bob {{uid}}", "description": "d", "body": "b", "tagList": ["bk{{uid}}"]}}
HTTP 201
[Captures]
bybob: jsonpath "$.article.slug"

POST {{host}}/api/articles/{{bybob}}/bookmark
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/articles/{{bycarol}}/bookmark
Authorization: Token {{alice}}
HTTP 200

# They follow each other, and Bob comments and favorites
POST {{host}}/api/profiles/bk2_{{uid}}/follow
Authorization: Token {{alice}}
HTTP 200

POST {{host}}/api/profiles/bk_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 200

POST {{host}}/api/articles/{{byalice}}/favorite
Authorization: Token {{bob}}
HTTP 200

POST {{host}}/api/articles/{{byalice}}/comments
Authorization: Token {{bob}}
{"comment": {"body": "From Bob"}}
HTTP 201
[Captures]
comment: jsonpath "$.comment.id"

POST {{host}}/api/articles/{{byalice}}/comments
Authorization: Token {{carol}}
{"comment": {"body": "From Carol"}}
HTTP 201

# Auth required
POST {{host}}/api/profiles/bk2_{{uid}}/block
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

DELETE {{host}}/api/profiles/bk2_{{uid}}/block
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

GET {{host}}/api/user/blocks
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

# Unknown user, and oneself
POST {{host}}/api/profiles/nobody_{{uid}}/block
Authorization: Token {{alice}}
HTTP 404
[Asserts]
jsonpath "$.errors.profile[0]" == "not found"

DELETE {{host}}/api/profiles/nobody_{{uid}}/block
Authorization: Token {{alice}}
HTTP 404
[Asserts]
jsonpath "$.errors.profile[0]" == "not found"

POST {{host}}/api/profiles/bk_{{uid}}/block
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

# Blocking twice keeps the first block
POST {{host}}/api/profiles/bk2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200
[Captures]
since: jsonpath "$.block.createdAt"
[Asserts]
jsonpath "$.*" count == 1
jsonpath "$.block.*" count == 2
jsonpath "$.block.username" == "bk2_{{uid}}"
jsonpath "$.block.createdAt" matches "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$"

POST {{host}}/api/profiles/bk2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.block.createdAt" == "{{since}}"

GET {{host}}/api/user/blocks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.blocks" count == 1
jsonpath "$.blocks[0].*" count == 2
jsonpath "$.blocks[0].username" == "bk2_{{uid}}"
jsonpath "$.blocks[0].createdAt" == "{{since}}"
jsonpath "$.blocksCount" == 1

# The follows ended
GET {{host}}/api/profiles/bk2_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.profile.*" count == 4
jsonpath "$.profile.following" == false

GET {{host}}/api/profiles/bk_{{uid}}
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.profile.following" == false

# What Bob is refused
POST {{host}}/api/profiles/bk_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 403
[Asserts]
jsonpath "$.errors.profile[0]" == "forbidden"

POST {{host}}/api/articles/{{byalice}}/favorite
Authorization: Token {{bob}}
HTTP 403
[Asserts]
jsonpath "$.errors.article[0]" == "forbidden"

POST {{host}}/api/articles/{{byalice}}/comments
Authorization: Token {{bob}}
{"comment": {"body": "Again"}}
HTTP 403
[Asserts]
jsonpath "$.errors.article[0]" == "forbidden"

# What Bob still does
GET {{host}}/api/articles/{{byalice}}
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.article.favorited" == true
jsonpath "$.article.favoritesCount" == 1

DELETE {{host}}/api/profiles/bk_{{uid}}/follow
Authorization: Token {{bob}}
HTTP 200

GET {{host}}/api/articles/{{byalice}}/comments
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 2

# Alice no longer sees his articles in the lists
GET {{host}}/api/articles?tag=bk{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].author.username" == "bk3_{{uid}}"
jsonpath "$.articles[1].author.username" == "bk_{{uid}}"

GET {{host}}/api/articles?author=bk2_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

GET {{host}}/api/search/articles?q={{uid}}&limit=1
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].author.username" == "bk3_{{uid}}"

GET {{host}}/api/search/articles?q={{uid}}&sort=popular
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].author.username" == "bk_{{uid}}"
jsonpath "$.articles[1].author.username" == "bk3_{{uid}}"

GET {{host}}/api/user/bookmarks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].author.username" == "bk3_{{uid}}"

GET {{host}}/api/articles/feed
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

# Nor his comments and notifications
GET {{host}}/api/articles/{{byalice}}/comments
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 1
jsonpath "$.comments[0].body" == "From Carol"

GET {{host}}/api/user/notifications
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.notifications" count == 1
jsonpath "$.notifications[0].actor.username" == "bk3_{{uid}}"
jsonpath "$.notificationsCount" == 1
jsonpath "$.unreadCount" == 1

# But she opens his article
GET {{host}}/api/articles/{{bybob}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.article.author.username" == "bk2_{{uid}}"

# Nothing changes for Carol or a visitor
GET {{host}}/api/articles?tag=bk{{uid}}
Authorization: Token {{carol}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 3

GET {{host}}/api/articles/{{byalice}}/comments
HTTP 200
[Asserts]
jsonpath "$.comments" count == 2

# Unblocking, twice, brings them back, without the follows
DELETE {{host}}/api/profiles/bk2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 204

DELETE {{host}}/api/profiles/bk2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 204

GET {{host}}/api/user/blocks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.blocksCount" == 0

GET {{host}}/api/articles?tag=bk{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 3

GET {{host}}/api/user/bookmarks
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2

GET {{host}}/api/articles/{{byalice}}/comments
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.comments" count == 2

GET {{host}}/api/user/notifications
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 3
jsonpath "$.notifications[0].type" == "comment"
jsonpath "$.notifications[1].type" == "comment"
jsonpath "$.notifications[2].type" == "favorite"

GET {{host}}/api/profiles/bk2_{{uid}}
Authorization: Token {{alice}}
HTTP 200
[Asserts]
jsonpath "$.profile.following" == false

# Bob undoes the rest while blocked again
POST {{host}}/api/profiles/bk2_{{uid}}/block
Authorization: Token {{alice}}
HTTP 200

DELETE {{host}}/api/articles/{{byalice}}/favorite
Authorization: Token {{bob}}
HTTP 200
[Asserts]
jsonpath "$.article.favoritesCount" == 0

DELETE {{host}}/api/articles/{{byalice}}/comments/{{comment}}
Authorization: Token {{bob}}
HTTP 204
