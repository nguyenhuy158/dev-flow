# Calendar mod

Google Calendar over several accounts: list, create, edit, delete, accept, maybe, decline. Open it from the command palette (Calendar).

## Setup

1. Google Cloud console: create an OAuth client of type Desktop app, enable the Google Calendar API.
2. Save its JSON as `~/.config/herdr-calendar/client.json` (mode 600).
3. Run `python3 ~/.config/herdr-app/mods/calendar/gcal.py auth` once per account; the browser asks which Google account.

Refresh tokens live in `~/.config/herdr-calendar/tokens.json` (mode 600), never in the repo. Remove an account by deleting its key there.

Gmail accounts: set the consent screen to In production, or Google expires the refresh token after 7 days. A Workspace account on an Internal app has no such limit.

## Commands

`gcal.py list --days N`, `create|update --account A [--id I] --fields JSON`, `delete|rsvp --account A --id I [--response accepted|declined|tentative]`. Every write sends updates to guests.
