# Remove Attached Sounds When Dead

A Foundry Virtual Tabletop module that controls Ambient Sounds attached to
tokens using Token Attacher.

## Features

- Stops attached Ambient Sounds when an actor reaches 0 HP.
- Stops attached sounds when the Dead status is applied.
- Restores attached sounds when the actor is healed or revived.
- Synchronises all attached sounds when the world starts.
- Supports Ambient Sounds stored under Token Attacher's `AmbientSound`
  attachment data.

## Requirements

- Foundry Virtual Tabletop Version 13
- Token Attacher
- D&D 5e

Midi-QOL is optional, but it can automatically apply the Dead status when an
NPC reaches 0 HP.

## Installation

Place the module in:
yy
```text
FoundryVTT/Data/modules/remove-attached-sounds-when-dead