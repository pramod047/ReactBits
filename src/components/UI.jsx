import BlurText from './BlurText';
import TextPressure from './TextPressure';

const UI = () => {
  return (
    <div className='flex flex-col items-center'>
      {/* <BlurText
        text="Isn't this so cool?!"
        delay={150}
        animateBy='words'
        direction='top'
        onAnimationComplete={() => undefined}
        className='text-2xl mb-8'
      /> */}

      <div style={{ position: 'relative' }}>
        <TextPressure
          text={`Isn't this cool?!`}
          flex={true}
          alpha={false}
          stroke={false}
          width={true}
          weight={true}
          italic={true}
          textColor='#ffffff'
          strokeColor='#ff0000'
          minFontSize={80}
        />
      </div>
    </div>
  );
};

export default UI;
