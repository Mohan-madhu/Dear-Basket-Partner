// ParentScreen.jsx
import React, { useState, useEffect } from "react";
import SectionComponent from "../Components/SectionComponent";
import DailyMilkRegistrationScreen from "./DailyMilkRegistrationScreen";
import Storage from "../../App_Utils/Services/StorageService";
import ViewDailyMilkRegistration from "./ViewDailyMilkRegistration";
import { MENU_KIND, getMenuKind } from "../../App_Utils/Utils/menuIdentity";

const log = (val = "", msg = "") => {
  console.log(`[MENU VIEW SCREEN] ${msg}`, val);
};

export default function MenuViewScreen({ MENU }) {
  //log(MENU);
  const [ROLE, setROLE] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sections, setSections] = useState([]);

  const getRole = async () => {
    var role = await Storage.getData("ROLE");
    //console.log(role);
    setROLE(role);
  };

  useEffect(() => {
    getRole();
  }, []);

  useEffect(() => {
    // simulate fetch
    setTimeout(() => {
      setSections([]);
      setLoading(true);
    }, 1000);
  }, []);

  if (ROLE && getMenuKind(MENU) === MENU_KIND.DAILY_MILK) {
    if (ROLE === "ADMIN") {
      return <ViewDailyMilkRegistration />;
    } else {
      return <DailyMilkRegistrationScreen />;
    }
  }
  return (
    <SectionComponent
      loading={loading}
      MENU={MENU}
      // placeholder="Search for atta, dal, coke…"
      onSearchPress={() => {}}
    />
  );
}
