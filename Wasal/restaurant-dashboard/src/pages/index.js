import React from "react";
import Sidebar from "../../src/components/Sidebar";

const Home = ({ restaurantId, onSignOut, staffUser }) => {
  return (
    <Sidebar
      onSignOut={onSignOut}
      restaurantId={restaurantId}
      staffUser={staffUser}
    />
  );
};

export default Home;
