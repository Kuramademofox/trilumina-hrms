import app, { ready, DB_TARGET } from './app.js';

const PORT = Number(process.env.PORT || 4000);

await ready;

app.listen(PORT, () => {
  console.log(`Trilumina PeopleOS API listening on http://localhost:${PORT} [${DB_TARGET}]`);
});
