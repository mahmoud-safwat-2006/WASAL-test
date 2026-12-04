import Sidebar from "../components/Sidebar";

const Home = ({ restaurantId, onSignOut, staffUser }) => {
  if (!restaurantId) return null;

  return (
    <Sidebar
      onSignOut={onSignOut}
      restaurantId={restaurantId}
      staffUser={staffUser}
    />
  );
};

export default Home;