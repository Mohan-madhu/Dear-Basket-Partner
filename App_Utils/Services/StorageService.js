import AsyncStorage from "@react-native-async-storage/async-storage";

const Storage= {
  async storeData(id, data) {
    // console.log(id,data)
    // console.log( JSON.stringify(data))
    try {
      await AsyncStorage.setItem(id, JSON.stringify(data));
    } catch (error) {
      console.error("Error storing data:", error);
    }
  },

  async getData(id) {
    try {
      const value = await AsyncStorage.getItem(id);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error("Error retrieving data:", error);
      return null;
    }
  },

  async removeData(id) {
    try {
      await AsyncStorage.removeItem(id);
    } catch (error) {
      console.error("Error removing data:", error);
    }
  },

  async clearPartnerSession() {
    try {
      await AsyncStorage.multiRemove([
        "USER",
        "USERID",
        "ROLE",
        "DATA",
        "ACCESS_TOKEN",
        "DEARKITCHEN_PARTNER",
        "DEARKITCHEN_KITCHEN",
      ]);
    } catch (error) {
      console.error("Error clearing partner session:", error);
      throw error;
    }
  },

  async removeDataByPrefixes(prefixes = []) {
    try {
      const normalizedPrefixes = prefixes.filter(Boolean).map(String);
      if (!normalizedPrefixes.length) return;

      const keys = await AsyncStorage.getAllKeys();
      const matchingKeys = keys.filter((key) =>
        normalizedPrefixes.some((prefix) => key.startsWith(prefix))
      );

      if (matchingKeys.length) {
        await AsyncStorage.multiRemove(matchingKeys);
      }
    } catch (error) {
      console.error("Error removing stored data by prefix:", error);
      throw error;
    }
  }
};

export default Storage; // ✅ Ensure this export
