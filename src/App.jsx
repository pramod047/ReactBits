import { useEffect, useState } from 'react';
import './App.css';
import SplashCursor from './components/SplashCursor';
import Orb from './components/StormeeIcon';
import UI from './components/UI';
import UnicornScene from 'unicornstudio-react';

function App() {
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [isAISpeaking, setIsAISpeaking] = useState(false);

  useEffect(() => {
    const id1 = setTimeout(() => {
      setIsAISpeaking(true);
    }, 2000);

    const id2 = setTimeout(() => {
      setIsAISpeaking(false);
    }, 5000);

    const id3 = setTimeout(() => {
      setIsUserSpeaking(true);
    }, 7000);

    const id4 = setTimeout(() => {
      setIsUserSpeaking(false);
    }, 10000);

    return () => {
      clearTimeout(id1);
      clearTimeout(id2);
      clearTimeout(id3);
      clearTimeout(id4);
    };
  }, []);

  return (
    <div className='flex justify-center items-center h-screen'>
      <UnicornScene projectId='CXakkdve8dKPf2ON6o0c' width={800} height={800} />
      {/* <SplashCursor />
      <UI /> */}
      {/* <div className='orb-parent'>
        <div className='orb-mask'>
          <Orb />
          <div className='orb-glow orb-glow-1' />
          <div className='orb-glow orb-glow-2' />
          <div className='orb-glow orb-glow-3' />
        </div>
      </div> */}
    </div>
  );
}

export default App;
