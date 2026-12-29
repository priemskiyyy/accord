# The shop on a phone

The same contract, the same generated hooks and the same client as `examples/shop`, in React Native. Only the screens are its own.

```sh
pnpm --filter @priemskiyyy/accord-example-shop dev:server
pnpm --filter @priemskiyyy/accord-example-expo ios
```

`pnpm test:phone` runs the app in the renderer of React Native, over the real server without a network. `pnpm test:metro` bundles it for both platforms and lets Hermes compile it. Neither of them is a phone.

It also ran on an iPhone 12 Pro and on a Galaxy A14, over a proxy that lost answers. [This is what was seen](../../docs/verification.md#on-two-phones). A phone needs the address of your computer as `HOST` in `index.tsx`.
