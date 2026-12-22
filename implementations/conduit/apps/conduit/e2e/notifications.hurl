# Setup: an author with one article, and a fan
POST {{host}}/api/users
{"user": {"username": "nt_{{uid}}", "email": "nt_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
author: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "nt2_{{uid}}", "email": "nt2_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
fan: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{author}}
{"article": {"title": "Notified {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
slug: jsonpath "$.article.slug"

# Auth required
GET {{host}}/api/user/notifications
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

POST {{host}}/api/user/notifications/read
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

POST {{host}}/api/user/notifications/00000000-0000-4000-8000-000000000000/read
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

# Empty list
GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 3
jsonpath "$.notifications" count == 0
jsonpath "$.notificationsCount" == 0
jsonpath "$.unreadCount" == 0

# A follow and a favorite, each twice, and a comment
POST {{host}}/api/profiles/nt_{{uid}}/follow
Authorization: Token {{fan}}
HTTP 200

POST {{host}}/api/profiles/nt_{{uid}}/follow
Authorization: Token {{fan}}
HTTP 200

POST {{host}}/api/articles/{{slug}}/favorite
Authorization: Token {{fan}}
HTTP 200

POST {{host}}/api/articles/{{slug}}/favorite
Authorization: Token {{fan}}
HTTP 200

POST {{host}}/api/articles/{{slug}}/comments
Authorization: Token {{fan}}
{"comment": {"body": "Nice"}}
HTTP 201
[Captures]
comment: jsonpath "$.comment.id"

# The author's own comment and favorite notify nobody
POST {{host}}/api/articles/{{slug}}/comments
Authorization: Token {{author}}
{"comment": {"body": "Thanks"}}
HTTP 201

POST {{host}}/api/articles/{{slug}}/favorite
Authorization: Token {{author}}
HTTP 200

# Newest first
GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Captures]
newest: jsonpath "$.notifications[0].id"
[Asserts]
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 3
jsonpath "$.notifications" count == 3
jsonpath "$.notifications[0].type" == "comment"
jsonpath "$.notifications[1].type" == "favorite"
jsonpath "$.notifications[2].type" == "follow"
jsonpath "$.notifications[0].*" count == 6
jsonpath "$.notifications[0].id" isString
jsonpath "$.notifications[0].createdAt" matches "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$"
jsonpath "$.notifications[0].read" == false
jsonpath "$.notifications[0].actor.*" count == 4
jsonpath "$.notifications[0].actor.username" == "nt2_{{uid}}"
jsonpath "$.notifications[0].actor.following" == false
jsonpath "$.notifications[0].article.*" count == 2
jsonpath "$.notifications[0].article.slug" == "{{slug}}"
jsonpath "$.notifications[0].article.title" == "Notified {{uid}}"
jsonpath "$.notifications[2].article" == null

# Pagination
GET {{host}}/api/user/notifications?limit=1&offset=1
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notifications" count == 1
jsonpath "$.notifications[0].type" == "favorite"
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 3

# Mark one as read, twice
POST {{host}}/api/user/notifications/{{newest}}/read
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 1
jsonpath "$.notification.id" == "{{newest}}"
jsonpath "$.notification.read" == true

POST {{host}}/api/user/notifications/{{newest}}/read
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notification.read" == true

GET {{host}}/api/user/notifications?limit=1
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 2

# Somebody else's, unknown and malformed ids
POST {{host}}/api/user/notifications/{{newest}}/read
Authorization: Token {{fan}}
HTTP 404
[Asserts]
jsonpath "$.errors.notification[0]" == "not found"

POST {{host}}/api/user/notifications/00000000-0000-4000-8000-000000000000/read
Authorization: Token {{author}}
HTTP 404

POST {{host}}/api/user/notifications/nope/read
Authorization: Token {{author}}
HTTP 404

# Mark all as read
POST {{host}}/api/user/notifications/read
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 1
jsonpath "$.unreadCount" == 0

# Following again makes a new, unread one
DELETE {{host}}/api/profiles/nt_{{uid}}/follow
Authorization: Token {{fan}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 2
jsonpath "$.unreadCount" == 0

POST {{host}}/api/profiles/nt_{{uid}}/follow
Authorization: Token {{fan}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notifications[0].type" == "follow"
jsonpath "$.notifications[0].read" == false
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 1

# A deleted comment takes its notification with it
DELETE {{host}}/api/articles/{{slug}}/comments/{{comment}}
Authorization: Token {{fan}}
HTTP 204

GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 2
jsonpath "$.notifications[1].type" == "favorite"

# So does a deleted article
DELETE {{host}}/api/articles/{{slug}}
Authorization: Token {{author}}
HTTP 204

GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 1
jsonpath "$.notifications[0].type" == "follow"
