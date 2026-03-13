# TCI Snake

This project now includes:

- a browser version for sharing on GitHub Pages
- the original Python `turtle` prototype

## Play Locally In Your Browser

Open [`index.html`](./index.html) in a browser, or run a tiny local web server:

```bash
python3 -m http.server
```

Then visit `http://localhost:8000`.

## GitHub Pages Publishing

1. Create a new GitHub repository.
2. Upload the files from this folder to that repository.
3. In GitHub, open `Settings` for the repository.
4. Open `Pages`.
5. Under `Build and deployment`, choose:
   - `Source`: `Deploy from a branch`
   - `Branch`: `main`
   - `Folder`: `/ (root)`
6. Save.
7. Wait about 1-2 minutes and GitHub will show you a public link.

Once that link works, you can paste it into Slack and your team can click and play.

## Browser Controls

- Arrow keys or `WASD`: move
- `Restart` button: start a new round

## Python Prototype

If you ever want to run the original desktop version:

```bash
python3 snake_game.py
```
