import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/latest/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

export const getPostsDuration = new Trend('get_posts', true);
export const getPostByIdDuration = new Trend('get_post_by_id', true);
export const getCommentsDuration = new Trend('get_post_comments', true);
export const getUsersDuration = new Trend('get_users', true);
export const createPostDuration = new Trend('create_post', true);
export const RateContentOK = new Rate('content_OK');

export const options = {
  thresholds: {
    // 90% of the responses must be faster than 6800ms
    http_req_duration: ['p(90)<6800'],
    // less than 25% of the requests may return an error
    http_req_failed: ['rate<0.25']
  },
  // ramp starting with 7 VUs, peaking at 92 VUs, 3.5 minutes (210s) in total
  vus: 7,
  stages: [
    { duration: '30s', target: 7 },
    { duration: '60s', target: 50 },
    { duration: '60s', target: 92 },
    { duration: '30s', target: 92 },
    { duration: '30s', target: 0 }
  ]
};

export function handleSummary(data) {
  return {
    './src/output/index.html': htmlReport(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true })
  };
}

const BASE_URL = __ENV.BASE_URL || 'https://jsonplaceholder.typicode.com';

const OK = 200;
const CREATED = 201;

const params = {
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  }
};

// Returns the parsed JSON body, or null when the body is not valid JSON
// (e.g. an HTML error page), so a bad response fails the checks instead of
// throwing inside the VU.
function parseBody(res) {
  try {
    return res.json();
  } catch (e) {
    return null;
  }
}

export default function () {
  // GET /posts - list all posts (JSONPlaceholder always returns 100)
  const postsRes = http.get(`${BASE_URL}/posts`, params);
  getPostsDuration.add(postsRes.timings.duration);
  const posts = parseBody(postsRes);
  RateContentOK.add(
    check(postsRes, {
      'GET Posts - Status 200': () => postsRes.status === OK,
      'GET Posts - Returns 100 posts': () =>
        Array.isArray(posts) && posts.length === 100
    })
  );

  // GET /posts/1 - single post
  const postRes = http.get(`${BASE_URL}/posts/1`, params);
  getPostByIdDuration.add(postRes.timings.duration);
  const post = parseBody(postRes);
  RateContentOK.add(
    check(postRes, {
      'GET Post by id - Status 200': () => postRes.status === OK,
      'GET Post by id - Returns post 1': () => post !== null && post.id === 1
    })
  );

  // GET /posts/1/comments - comments of a post (post 1 has 5)
  const commentsRes = http.get(`${BASE_URL}/posts/1/comments`, params);
  getCommentsDuration.add(commentsRes.timings.duration);
  const comments = parseBody(commentsRes);
  RateContentOK.add(
    check(commentsRes, {
      'GET Post comments - Status 200': () => commentsRes.status === OK,
      'GET Post comments - All belong to post 1': () =>
        Array.isArray(comments) &&
        comments.length > 0 &&
        comments.every(comment => comment.postId === 1)
    })
  );

  // GET /users - list all users (JSONPlaceholder always returns 10)
  const usersRes = http.get(`${BASE_URL}/users`, params);
  getUsersDuration.add(usersRes.timings.duration);
  const users = parseBody(usersRes);
  RateContentOK.add(
    check(usersRes, {
      'GET Users - Status 200': () => usersRes.status === OK,
      'GET Users - Returns 10 users': () =>
        Array.isArray(users) && users.length === 10
    })
  );

  // POST /posts - JSONPlaceholder fakes the write and answers 201 with id 101
  const payload = JSON.stringify({
    title: 'k6 performance testing',
    body: 'Created by the k6 load test',
    userId: 1
  });
  const createRes = http.post(`${BASE_URL}/posts`, payload, params);
  createPostDuration.add(createRes.timings.duration);
  const created = parseBody(createRes);
  RateContentOK.add(
    check(createRes, {
      'POST Post - Status 201': () => createRes.status === CREATED,
      'POST Post - Echoes the sent title': () =>
        created !== null && created.title === 'k6 performance testing'
    })
  );

  // Think time between iterations, keeps the load polite for the public API
  sleep(1);
}
