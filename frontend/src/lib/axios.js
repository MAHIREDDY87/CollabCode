import axios from "axios";

const SERVER_IP = "13.239.246.154";
const BASE_URL =
  import.meta.env.MODE === "development"
    ? `https://${SERVER_IP}:5001/api`
    : "/api";

export const axiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true, // send cookies with the request
});
