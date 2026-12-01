import React from "react";
import Home from "./components/Home";
import Host from "./components/Host";
import Join from "./components/Join";
import WaitingRoom from "./components/WaitingRoom";
import Game from "./components/Game";
import GameHost from "./components/GameHost";

import { SocketProvider } from "./SocketContext";
import { LanguageProvider } from "./LanguageContext";
import { TrackPreviewProvider } from "./TrackPreview";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

const App = () => (
  <LanguageProvider>
    <SocketProvider>
      <Router>
        <TrackPreviewProvider>
          <Routes>
            <Route exact path="/" element={<Home />} />
            <Route exact path="/host" element={<Host />} />
            <Route exact path="/join" element={<Join />} />
            <Route path="/join/:roomId" element={<Join />} />
            <Route exact path="/waitingroom/:roomId" element={<WaitingRoom />} />
            <Route exact path="/game/:roomId" element={<Game />} />
            <Route exact path="/gamehost/:roomId" element={<GameHost />} />
          </Routes>
        </TrackPreviewProvider>
      </Router>
    </SocketProvider>
  </LanguageProvider>
);

export default App;
