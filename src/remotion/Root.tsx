import { Composition, registerRoot, type AnyZodObject } from 'remotion';
import { LongFormVideo, type LongFormVideoProps } from './LongFormVideo';
import { compositionDurationInFrames, FPS } from './duration';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition<AnyZodObject, LongFormVideoProps>
      id="LongFormVideo"
      component={LongFormVideo}
      fps={FPS}
      width={1920}
      height={1080}
      durationInFrames={FPS * 60}
      defaultProps={{ scenes: [] }}
      calculateMetadata={async ({ props }) => ({
        durationInFrames: compositionDurationInFrames(props.scenes),
      })}
    />
  );
};

registerRoot(RemotionRoot);
