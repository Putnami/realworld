-- Demo data: the users johndoe and janedoe (password "password123", bcrypt)
-- with a few articles, tags, a follow, a favorite and a comment.
INSERT INTO users (username, email, password_hash, bio, image) VALUES
  ('johndoe', 'john@example.com', '$2b$10$gYWBy/wUJoj1nmMYTMxtpul84rZaGd9n6aE7dorKxmknhWd7h3oXu',
   'I write about building web applications.', NULL),
  ('janedoe', 'jane@example.com', '$2b$10$gYWBy/wUJoj1nmMYTMxtpul84rZaGd9n6aE7dorKxmknhWd7h3oXu',
   'Frontend developer and occasional writer.', NULL);

INSERT INTO articles (slug, title, description, body, author_id, created_at, updated_at)
SELECT v.slug, v.title, v.description, v.body, u.id, v.at, v.at
FROM (VALUES
  ('welcome-to-conduit', 'Welcome to Conduit', 'What this place is about',
   E'Conduit is a place to share your knowledge.\n\n## Getting started\n\nSign up, follow people and write your first article.',
   'johndoe', now() - interval '3 days'),
  ('how-to-train-your-dragon', 'How to train your dragon', 'Ever wonder how?',
   E'It takes a **Jacobian**, patience and a lot of fish.',
   'johndoe', now() - interval '2 days'),
  ('server-rendering-in-practice', 'Server rendering in practice', 'HTML first, JavaScript second',
   E'Render on the server, send HTML, and add JavaScript only where it helps.',
   'janedoe', now() - interval '1 day')
) AS v (slug, title, description, body, username, at)
JOIN users u ON u.username = v.username;

INSERT INTO article_tags (article_id, tag, position)
SELECT a.id, v.tag, v.position
FROM (VALUES
  ('welcome-to-conduit', 'welcome', 0),
  ('welcome-to-conduit', 'conduit', 1),
  ('how-to-train-your-dragon', 'dragons', 0),
  ('how-to-train-your-dragon', 'training', 1),
  ('server-rendering-in-practice', 'webdev', 0),
  ('server-rendering-in-practice', 'conduit', 1)
) AS v (slug, tag, position)
JOIN articles a ON a.slug = v.slug;

INSERT INTO follows (follower_id, followee_id)
SELECT j.id, d.id FROM users j, users d WHERE j.username = 'janedoe' AND d.username = 'johndoe';

INSERT INTO favorites (user_id, article_id)
SELECT u.id, a.id FROM users u, articles a WHERE u.username = 'janedoe' AND a.slug = 'welcome-to-conduit';

INSERT INTO comments (article_id, author_id, body)
SELECT a.id, u.id, 'Great introduction, thanks!'
FROM users u, articles a WHERE u.username = 'janedoe' AND a.slug = 'welcome-to-conduit';
