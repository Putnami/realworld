# Setup: the author, two readers, two articles
POST {{host}}/api/users
{"user": {"username": "na_{{uid}}", "email": "na_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_na: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "nb_{{uid}}", "email": "nb_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_nb: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "nc_{{uid}}", "email": "nc_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_nc: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{t_na}}
{"article": {"title": "Note One {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
s1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_na}}
{"article": {"title": "Note Two {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
s2: jsonpath "$.article.slug"

# Auth required
GET {{host}}/api/user/notifications
HTTP 401

POST {{host}}/api/user/notifications/read
HTTP 401

POST {{host}}/api/user/notifications/1/read
HTTP 401

# Nothing yet
GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 3
jsonpath "$.notifications" count == 0
jsonpath "$.notificationsCount" == 0
jsonpath "$.unreadCount" == 0

# B follows, twice, favorites and comments
POST {{host}}/api/profiles/na_{{uid}}/follow
Authorization: Token {{t_nb}}
HTTP 200

POST {{host}}/api/profiles/na_{{uid}}/follow
Authorization: Token {{t_nb}}
HTTP 200

POST {{host}}/api/articles/{{s1}}/favorite
Authorization: Token {{t_nb}}
HTTP 200

POST {{host}}/api/articles/{{s1}}/favorite
Authorization: Token {{t_nb}}
HTTP 200

POST {{host}}/api/articles/{{s1}}/comments
Authorization: Token {{t_nb}}
{"comment": {"body": "First"}}
HTTP 201
[Captures]
c1: jsonpath "$.comment.id"

# C comments on the other article
POST {{host}}/api/articles/{{s2}}/comments
Authorization: Token {{t_nc}}
{"comment": {"body": "Second"}}
HTTP 201
[Captures]
c2: jsonpath "$.comment.id"

# Their own actions notify nobody
POST {{host}}/api/articles/{{s1}}/favorite
Authorization: Token {{t_na}}
HTTP 200

POST {{host}}/api/articles/{{s1}}/comments
Authorization: Token {{t_na}}
{"comment": {"body": "Mine"}}
HTTP 201

POST {{host}}/api/profiles/na_{{uid}}/follow
Authorization: Token {{t_na}}
HTTP 200

# Four, newest first
GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Captures]
n0: jsonpath "$.notifications[0].id"
n3: jsonpath "$.notifications[3].id"
[Asserts]
jsonpath "$.notificationsCount" == 4
jsonpath "$.unreadCount" == 4
jsonpath "$.notifications" count == 4
jsonpath "$.notifications[0].*" count == 6
jsonpath "$.notifications[0].id" exists
jsonpath "$.notifications[0].type" == "comment"
jsonpath "$.notifications[0].actor.username" == "nc_{{uid}}"
jsonpath "$.notifications[0].article.slug" == "{{s2}}"
jsonpath "$.notifications[0].article.title" == "Note Two {{uid}}"
jsonpath "$.notifications[0].article.*" count == 2
jsonpath "$.notifications[1].type" == "comment"
jsonpath "$.notifications[1].article.slug" == "{{s1}}"
jsonpath "$.notifications[2].type" == "favorite"
jsonpath "$.notifications[2].actor.username" == "nb_{{uid}}"
jsonpath "$.notifications[3].type" == "follow"
jsonpath "$.notifications[3].article" == null
jsonpath "$.notifications[3].actor.*" count == 4
jsonpath "$.notifications[3].actor.following" == false
jsonpath "$.notifications[3].read" == false
jsonpath "$.notifications[3].createdAt" matches "^\\d{4}-\\d{2}-\\d{2}T"

# Pages
GET {{host}}/api/user/notifications?limit=1&offset=1
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notifications" count == 1
jsonpath "$.notifications[0].type" == "comment"
jsonpath "$.notifications[0].article.slug" == "{{s1}}"
jsonpath "$.notificationsCount" == 4
jsonpath "$.unreadCount" == 4

# Private to the user
GET {{host}}/api/user/notifications
Authorization: Token {{t_nb}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 0

# Mark one as read, twice
POST {{host}}/api/user/notifications/{{n3}}/read
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notification.type" == "follow"
jsonpath "$.notification.read" == true
jsonpath "$.notification.*" count == 6

POST {{host}}/api/user/notifications/{{n3}}/read
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notification.read" == true

# Someone else's, or unknown
POST {{host}}/api/user/notifications/{{n0}}/read
Authorization: Token {{t_nb}}
HTTP 404

POST {{host}}/api/user/notifications/99999999/read
Authorization: Token {{t_na}}
HTTP 404

POST {{host}}/api/user/notifications/no-such-id/read
Authorization: Token {{t_na}}
HTTP 404

POST {{host}}/api/user/notifications/00000000-0000-4000-8000-000000000000/read
Authorization: Token {{t_na}}
HTTP 404

GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 4
jsonpath "$.unreadCount" == 3
jsonpath "$.notifications[3].read" == true
jsonpath "$.notifications[0].read" == false

# Mark them all
POST {{host}}/api/user/notifications/read
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.unreadCount" == 0

GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 4
jsonpath "$.unreadCount" == 0
jsonpath "$.notifications[?(@.read == false)]" not exists

# The actor is seen as they are now, by the reader
POST {{host}}/api/profiles/nb_{{uid}}/follow
Authorization: Token {{t_na}}
HTTP 200

PUT {{host}}/api/user
Authorization: Token {{t_nb}}
{"user": {"bio": "New bio", "username": "nb2_{{uid}}"}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notifications[2].actor.username" == "nb2_{{uid}}"
jsonpath "$.notifications[2].actor.bio" == "New bio"
jsonpath "$.notifications[2].actor.following" == true

# Unfavorite and unfollow remove, and doing it again notifies again
DELETE {{host}}/api/articles/{{s1}}/favorite
Authorization: Token {{t_nb}}
HTTP 200

DELETE {{host}}/api/profiles/na_{{uid}}/follow
Authorization: Token {{t_nb}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 2
jsonpath "$.notifications[?(@.type == 'comment')]" count == 2

POST {{host}}/api/articles/{{s1}}/favorite
Authorization: Token {{t_nb}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 1
jsonpath "$.notifications[0].type" == "favorite"
jsonpath "$.notifications[0].read" == false

# A deleted comment takes its notification
DELETE {{host}}/api/articles/{{s2}}/comments/{{c2}}
Authorization: Token {{t_nc}}
HTTP 204

GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 2
jsonpath "$.notifications[?(@.article.slug == '{{s2}}')]" not exists

# A renamed article shows its new title
PUT {{host}}/api/articles/{{s1}}
Authorization: Token {{t_na}}
{"article": {"title": "Renamed {{uid}}"}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notifications[0].article.title" == "Renamed {{uid}}"

# A deleted article takes its notifications
DELETE {{host}}/api/articles/{{s1}}
Authorization: Token {{t_na}}
HTTP 204

GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 0
jsonpath "$.unreadCount" == 0
jsonpath "$.notifications" count == 0

# Twenty by default
POST {{host}}/api/articles
Authorization: Token {{t_na}}
{"article": {"title": "Note Three {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
s3: jsonpath "$.article.slug"

POST {{host}}/api/articles/{{s3}}/comments
Authorization: Token {{t_nc}}
[Options]
repeat: 22
{"comment": {"body": "again"}}
HTTP 201

GET {{host}}/api/user/notifications
Authorization: Token {{t_na}}
HTTP 200
[Asserts]
jsonpath "$.notifications" count == 20
jsonpath "$.notificationsCount" == 22
jsonpath "$.unreadCount" == 22

# The existing objects are unchanged
GET {{host}}/api/articles/{{s3}}
Authorization: Token {{t_nb}}
HTTP 200
[Asserts]
jsonpath "$.article.*" count == 10
