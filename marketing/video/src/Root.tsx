import { Composition, continueRender, delayRender } from 'remotion'

import { ADS } from './ads'
import { Ad, type AdProps } from './Ad'
import { FPS, H, W } from './brand'
import { fontsReady } from './fonts'
import { layout } from './timeline'

const handle = delayRender('Loading Onest')
void fontsReady.then(() => continueRender(handle))

// One composition per generated ad (scripts/make-ads.mjs, then npm run voice).
export function RemotionRoot() {
  return (
    <>
      {ADS.map(({ ad, timing }) => (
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
