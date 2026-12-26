# The shop on a phone

The same contract, the same generated hooks and the same client as `examples/shop`, in React Native. Only the screens are its own.

```sh
pnpm --filter @priemskiyyy/accord-example-shop dev:server
pnpm --filter @priemskiyyy/accord-example-expo ios
```

`pnpm test:phone` runs the app in the renderer of React Native, over the real server without a network. `pnpm test:metro` bundles it for both platforms and lets Hermes compile it. Neither of them is a phone.
