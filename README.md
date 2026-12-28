# Fergs Basketball

Fergs against Duke Bear, one-on-one on Coach K Court in Cameron Indoor Stadium. It is the basketball minigame from
[mmtxmas](https://github.com/andrewchen3019/mmtxmas) as a game of its own, now for two players.

- **2 players, 1 keyboard**: Fergs on the left half of the keyboard, Duke Bear on the right half
- **Play online**: one player opens a room and sends the link or the four-letter code to the other. Works on phones too
- **Solo**: the original game against the computer, with its difficulty levels

First to 11. Baskets count two, or three from behind the arc. After a rebound or a steal, take the ball back past the arc.
The first ball is drawn at random; the other player gets it in the next game.

## Run it

```bash
npm install
```

```bash
npm run dev
```

`npm run dev` also runs the rooms for online games. To play with somebody on the same network, use `npm run dev -- --host`
and send the other player the link shown in the room, not a `localhost` address, which only works on your own computer. If the
link cannot be reached, allow Node through your computer's firewall and turn off any VPN. Campus and guest Wi-Fi often keep
devices apart; a phone's hotspot works instead.

For real use, build it and start the server (port 3000, or `PORT`):

```bash
npm run build
```

```bash
npm start
```

Online games need this server, which passes messages between the two players over a WebSocket, so host it somewhere that
runs Node. Rooms are kept in memory, so run a single instance. On a static host (`dist/` alone) everything but online
play works.

## Controls

| | Fergs | Duke Bear | Solo and online |
| --- | --- | --- | --- |
| Move | W A S D | Arrow keys | W A S D or arrow keys |
| Shoot, or jump on defence | Space | Enter | Space or mouse |
| Dribble move, or steal | E | / | E |
| Post up (hold) | C | . | C |
| Sprint | Left Shift | Right Shift | Shift |

Hold the shoot button and let go in the green; a quick tap is a pump fake. Close to the basket it is a dunk or a layup.
For everybody: R instant replay, Q stop, H controls, P N B music, M mute, G graphics quality.

Some keyboards cannot report many keys at once. If presses go missing with two at one keyboard, plug in a second one.

## How it works

| File | |
| --- | --- |
| `src/match.js` | the rules, the ball, and Duke Bear played by the computer (from the original game) |
| `src/versus.js` | the same match with a player on either side |
| `src/hoops.js` | what it looks and sounds like, the camera and the controls |
| `src/net.js`, `server/rooms.js` | online play: the room opener's browser runs the match, the other sends its buttons |
| `src/direct.js` | the direct line between the two browsers (WebRTC); the server only introduces them, and takes over where it is not possible. Uses Google's public STUN server |
| `src/predict.js` | shows the guest their own moves at once instead of after the trip to the host and back |
| `src/court.js`, `src/arena/` | the stadium and the crowd |

`npm test` checks the rules, the rooms and the connection. Sound credits are in `public/sounds/CREDITS.md`.
