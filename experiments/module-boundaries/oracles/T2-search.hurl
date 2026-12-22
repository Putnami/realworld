# Setup: the words carry the run id, so that other articles never match
POST {{host}}/api/users
{"user": {"username": "zed_{{uid}}", "email": "zed_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_zed: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "amy_{{uid}}", "email": "amy_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_amy: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "fan_{{uid}}", "email": "fan_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
t_fan: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{t_zed}}
{"article": {"title": "Alpha{{uid}} first", "description": "d", "body": "plain text", "tagList": ["st{{uid}}"]}}
HTTP 201
[Captures]
s1: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_amy}}
{"article": {"title": "Second", "description": "d", "body": "the body says ALPHA{{uid}} once", "tagList": []}}
HTTP 201
[Captures]
s2: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_amy}}
{"article": {"title": "Beta{{uid}} third", "description": "d", "body": "nothing here", "tagList": []}}
HTTP 201
[Captures]
s3: jsonpath "$.article.slug"

POST {{host}}/api/articles
Authorization: Token {{t_zed}}
{"article": {"title": "100%_{{uid}} done", "description": "d", "body": "x", "tagList": []}}
HTTP 201
[Captures]
s4: jsonpath "$.article.slug"

# Title and body, any case, newest first, signed out
GET {{host}}/api/search/articles?q=alpha{{uid}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 2
jsonpath "$.articles[0].*" count == 9
jsonpath "$.articles[0].body" not exists
jsonpath "$.articles[1].tagList" count == 1
jsonpath "$.articles[1].author.username" == "zed_{{uid}}"
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{s2}}"
jsonpath "$.articles[1].slug" == "{{s1}}"

# Inside a word
GET {{host}}/api/search/articles?q=lpha{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{s2}}"
jsonpath "$.articles[1].slug" == "{{s1}}"

# The author's name
GET {{host}}/api/search/articles?q=AMY_{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{s3}}"
jsonpath "$.articles[1].slug" == "{{s2}}"

# Each word, in any place
GET {{host}}/api/search/articles?q=alpha{{uid}}%20%20amy_{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{s2}}"

GET {{host}}/api/search/articles?q=third%20beta{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{s3}}"

GET {{host}}/api/search/articles?q=alpha{{uid}}%20beta{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

# Tags are not searched
GET {{host}}/api/search/articles?q=st{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

# % and _ are ordinary characters
GET {{host}}/api/search/articles?q=0%25_{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{s4}}"

GET {{host}}/api/search/articles?q=1%25{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

GET {{host}}/api/search/articles?q=amy%25{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

# Popular: favorites plus comments
POST {{host}}/api/articles/{{s1}}/favorite
Authorization: Token {{t_fan}}
HTTP 200

POST {{host}}/api/articles/{{s1}}/favorite
Authorization: Token {{t_amy}}
HTTP 200

POST {{host}}/api/articles/{{s2}}/comments
Authorization: Token {{t_fan}}
{"comment": {"body": "one"}}
HTTP 201

GET {{host}}/api/search/articles?q=alpha{{uid}}&sort=popular
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{s1}}"
jsonpath "$.articles[1].slug" == "{{s2}}"
jsonpath "$.articles[0].favoritesCount" == 2

POST {{host}}/api/articles/{{s2}}/comments
Authorization: Token {{t_fan}}
{"comment": {"body": "two"}}
HTTP 201

# Newest first among equals
GET {{host}}/api/search/articles?q=alpha{{uid}}&sort=popular
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{s2}}"
jsonpath "$.articles[1].slug" == "{{s1}}"

POST {{host}}/api/articles/{{s1}}/comments
Authorization: Token {{t_fan}}
{"comment": {"body": "three"}}
HTTP 201

POST {{host}}/api/articles/{{s1}}/comments
Authorization: Token {{t_fan}}
{"comment": {"body": "four"}}
HTTP 201

# Seen by the reader
GET {{host}}/api/search/articles?q=alpha{{uid}}&sort=popular
Authorization: Token {{t_fan}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{s1}}"
jsonpath "$.articles[1].slug" == "{{s2}}"
jsonpath "$.articles[0].favorited" == true

# Pages, in both orders
GET {{host}}/api/search/articles?q=_{{uid}}&sort=popular&limit=2
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 4
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{s1}}"
jsonpath "$.articles[1].slug" == "{{s2}}"

GET {{host}}/api/search/articles?q=_{{uid}}&sort=popular&limit=2&offset=2
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 4
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{s4}}"
jsonpath "$.articles[1].slug" == "{{s3}}"

GET {{host}}/api/search/articles?q=_{{uid}}&sort=recent&limit=1&offset=3
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 4
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{s1}}"

# An unknown order
GET {{host}}/api/search/articles?q=alpha{{uid}}&sort=best
HTTP 422
[Asserts]
jsonpath "$.errors.sort[0]" == "is invalid"

# Without a text, every article
GET {{host}}/api/search/articles
HTTP 200
[Asserts]
jsonpath "$.articles[0].slug" == "{{s4}}"
jsonpath "$.articlesCount" >= 4

GET {{host}}/api/search/articles?q=%20&limit=1
HTTP 200
[Asserts]
jsonpath "$.articles[0].slug" == "{{s4}}"

# A new name, a deleted comment, a deleted article
PUT {{host}}/api/user
Authorization: Token {{t_amy}}
{"user": {"username": "renamed_{{uid}}"}}
HTTP 200

GET {{host}}/api/search/articles?q=renamed_{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 2
jsonpath "$.articles" count == 2
jsonpath "$.articles[0].slug" == "{{s3}}"
jsonpath "$.articles[1].slug" == "{{s2}}"

GET {{host}}/api/search/articles?q=amy_{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 0
jsonpath "$.articles" count == 0

DELETE {{host}}/api/articles/{{s2}}
Authorization: Token {{t_amy}}
HTTP 204

GET {{host}}/api/search/articles?q=alpha{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articlesCount" == 1
jsonpath "$.articles" count == 1
jsonpath "$.articles[0].slug" == "{{s1}}"

# Twenty by default
POST {{host}}/api/articles
Authorization: Token {{t_zed}}
[Options]
repeat: 23
{"article": {"title": "Many m{{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
s5: jsonpath "$.article.slug"

GET {{host}}/api/search/articles?q=m{{uid}}
HTTP 200
[Asserts]
jsonpath "$.articles" count == 20
jsonpath "$.articlesCount" == 23
