import axios from "axios";
const baseURL = import.meta.env.VITE_API_URL;
const apiPath = import.meta.env.VITE_API_PATH;
// 2026-12-25：登入 API。錯誤不在這裡攔截，交給呼叫端處理，
// 避免回傳 undefined 導致呼叫端讀取 success 時出錯。
export async function signin(username, password) {
  const url = `${baseURL}/admin/signin`;
  const response = await axios.post(url, { username, password });
  return response.data;
}

// 2026-12-25：驗證登入 API，確認目前 Authorization header 內的 token 是否有效。
// token 無效或過期時，API 會回傳錯誤狀態碼，axios 會直接丟出例外。
export async function checkLogin() {
  const url = `${baseURL}/api/user/check`;
  const response = await axios.post(url);
  return response.data;
}

// 2026-12-25：登出 API，讓目前 Authorization header 內的 token 失效。
export async function logout() {
  const url = `${baseURL}/logout`;
  const response = await axios.post(url);
  return response.data;
}

// 2026-12-25：取得後台全部產品。失敗時丟出例外，
// 避免回傳 undefined 讓畫面讀取 products.length 時出錯。
export async function getProducts() {
  const url = `${baseURL}/api/${apiPath}/admin/products/all`;
  const response = await axios.get(url);
  return Object.values(response.data.products);
}

// 2026-12-26: 新增產品 API，將 product 資料傳給後端，失敗時丟出例外。
export async function postProduct(product) {
  const url = `${baseURL}/api/${apiPath}/admin/product`;
  const response = await axios.post(url, { data: product });
  return response.data;
}

// 2026-12-26: 更新產品 API，將 product 資料傳給後端，失敗時丟出例外。
export async function putProduct(product) {
  const url = `${baseURL}/api/${apiPath}/admin/product/${product.id}`;
  const response = await axios.put(url, { data: product });
  return response.data;
}

// 2026-12-26: 刪除產品 API，將 productId 傳給後端，失敗時丟出例外。
export async function deleteProduct(productId) {
  const url = `${baseURL}/api/${apiPath}/admin/product/${productId}`;
  const response = await axios.delete(url);
  return response.data;
}
