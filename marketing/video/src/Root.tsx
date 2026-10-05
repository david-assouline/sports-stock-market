import { Composition, continueRender, delayRender } from 'remotion'

import adA from '../ads/stock-market-for-teams.json'
import adB from '../ads/bought-the-habs.json'
import timingA from '../public/voice/stock-market-for-teams/timing.json'
import timingB from '../public/voice/bought-the-habs/timing.json'
import { Ad, type AdProps } from './Ad'
import { FPS, H, W } from './brand'
import { fontsReady } from './fonts'
import { layout, type Timing } from './timeline'

const handle = delayRender('Loading Onest')
void fontsReady.then(() => continueRender(handle))

// One composition per ad in ads/. Run `npm run voice` after editing a script.
const ads = [
  { ad: adA, timing: timingA as Timing },
  { ad: adB, timing: timingB as Timing },
]

export function RemotionRoot() {
  return (
    <>
      {ads.map(({ ad, timing }) => (
        <Composition
          key={ad.id}
          id={ad.id}
          component={Ad}
          width={W}
          height={H}
          fps={FPS}
          durationInFrames={layout(timing).total}
          defaultProps={{ id: ad.id, team: ad.team, timing } satisfies AdProps}
        />
      ))}
    </>
  )
}
