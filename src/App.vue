<script setup>
import { onMounted, ref } from "vue";
import axios from "axios";

import "bootstrap/dist/css/bootstrap.min.css";
import { Modal } from "bootstrap";
import {
  signin,
  checkLogin,
  logout,
  getProducts,
  putProduct,
  postProduct,
  deleteProduct,
} from "./api/axios";
const loginStatus = ref(false);
const products = ref([]);
const username = ref("");
const password = ref("");
const tempProduct = ref(null);
// 2026-12-26：新增/編輯表單專用的資料，永遠是物件，v-model 才能寫入。
const emptyProduct = () => ({
  title: "",
  category: "",
  unit: "",
  description: "",
  origin_price: 0,
  price: 0,
  imageUrl: "",
  is_enabled: 0,
});
const editProduct = ref(emptyProduct());
// 2026-12-26：等待確認刪除的產品。
const deleteTarget = ref(null);
const editModalRef = ref(null);
const deleteModalRef = ref(null);
// 2026-12-25：驗證 token 期間為 true，避免登入表單在驗證完成前閃現。
const isChecking = ref(true);
// 2026-12-25：設定 API 共用的 Authorization header。
// 此 API 直接帶 token 即可，不需要加上 Bearer 前綴。
const setAuthToken = (token) => {
  axios.defaults.headers.common["Authorization"] = token;
};

// 2026-12-25：清除失效的 token（cookie 與 header 都移除）。
const clearAuthToken = () => {
  document.cookie = "hexToken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  delete axios.defaults.headers.common["Authorization"];
};

// 2026-12-25：取得產品列表。與登入流程分開處理錯誤，
// 即使取得產品失敗，也不影響已登入的畫面切換。
const fetchProducts = async () => {
  try {
    products.value = await getProducts();
  } catch (error) {
    console.error("取得產品列表失敗", error);
  }
};

// 2026-12-25：送出登入表單。成功後儲存 token、切換到產品頁並載入產品。
const handleSubmit = async () => {
  try {
    const { success, token, expired } = await signin(
      username.value,
      password.value,
    );
    if (!success) return;

    document.cookie = `hexToken=${token}; expires=${new Date(expired).toUTCString()}; path=/`;
    setAuthToken(token);
    loginStatus.value = true;
    await fetchProducts();
  } catch (error) {
    console.error("登入失敗", error);
  }
};

// 2026-12-25：清除登入狀態與畫面資料，回到登入頁。
const resetToLogin = () => {
  clearAuthToken();
  loginStatus.value = false;
  products.value = [];
  tempProduct.value = null;
  password.value = "";
};

// 2026-12-25：呼叫登出 API，成功後回到登入頁。
const handleLogout = async () => {
  try {
    await logout();
    resetToLogin();
  } catch (error) {
    console.error("登出失敗", error);
    // token 已失效時此 API 回傳 400（401 一併處理），視同登出；
    // 其他錯誤維持登入狀態，讓使用者可再試一次。
    if ([400, 401].includes(error.response?.status)) resetToLogin();
  }
};

// 2026-12-26：開啟 Modal 前先準備表單資料。
const openAddModal = () => {
  editProduct.value = emptyProduct();
};

// 2026-12-26：複製一份再編輯，按取消時列表資料不會被改到。
const openEditModal = (product) => {
  editProduct.value = { ...product };
};

const hideModal = (element) => Modal.getInstance(element)?.hide();

// 2026-12-26：有 id 代表編輯，沒有則是新增。成功後關閉 Modal 並更新列表。
const handleSave = async () => {
  try {
    if (editProduct.value.id) {
      await putProduct(editProduct.value);
    } else {
      await postProduct(editProduct.value);
    }
    hideModal(editModalRef.value);
    tempProduct.value = null;
    await fetchProducts();
  } catch (error) {
    console.error("儲存產品失敗", error);
  }
};

// 2026-12-26：在刪除 Modal 按下確認後才呼叫刪除 API。
const handleDelete = async () => {
  try {
    await deleteProduct(deleteTarget.value.id);
    hideModal(deleteModalRef.value);
    if (tempProduct.value?.id === deleteTarget.value.id) {
      tempProduct.value = null;
    }
    await fetchProducts();
  } catch (error) {
    console.error("刪除產品失敗", error);
  }
};

// 2026-12-25：進入頁面時，若 cookie 有 token，先呼叫驗證登入 API，
// 確認有效後才切換畫面並取得產品；無效則清除 token、停留在登入頁。
onMounted(async () => {
  const savedToken = document.cookie
    .split("; ")
    .find((item) => item.startsWith("hexToken="))
    ?.slice("hexToken=".length);

  if (!savedToken) {
    isChecking.value = false;
    return;
  }

  setAuthToken(savedToken);
  try {
    await checkLogin();
    loginStatus.value = true;
    await fetchProducts();
  } catch (error) {
    console.error("驗證登入失敗", error);
    // 只有 token 被判定無效（401）才刪除；網路等暫時性錯誤保留 cookie。
    if (error.response?.status === 401) clearAuthToken();
  } finally {
    isChecking.value = false;
  }
});
</script>

<template>
  <!-- 2026-12-25：驗證 token 期間顯示提示文字 -->
  <div v-if="isChecking && !loginStatus" class="text-center py-5">
    驗證登入中...
  </div>
  <div v-else-if="loginStatus">
    <div class="container">
      <!-- 2026-12-25：登出按鈕，點擊後呼叫登出 API -->
      <div class="d-flex justify-content-end pt-3">
        <button
          type="button"
          class="btn btn-success me-2"
          data-bs-toggle="modal"
          data-bs-target="#editModal"
          @click="openAddModal"
        >
          新增產品
        </button>
        <button type="button" class="btn btn-danger" @click="handleLogout">
          登出
        </button>
      </div>
      <div class="row py-3">
        <div class="col-md-6">
          <h2>產品列表</h2>

          <table class="table table-hover mt-4">
            <thead>
              <tr>
                <th width="150">產品名稱</th>
                <th width="120">原價</th>
                <th width="120">售價</th>
                <th width="150">是否啟用</th>
                <th width="400">查看細節</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="product in products" :key="product.id">
                <td width="150">{{ product.title }}</td>
                <td width="120">{{ product.origin_price }}</td>
                <td width="120">{{ product.price }}</td>
                <td width="150">
                  <span v-if="product.is_enabled" class="text-success fw-bold">
                    啟用
                  </span>
                  <span v-else class="text-black fw-bold">未啟用</span>
                </td>
                <td width="400">
                  <button
                    type="button"
                    class="btn btn-success me-2"
                    data-bs-toggle="modal"
                    data-bs-target="#editModal"
                    @click="openEditModal(product)"
                  >
                    編輯
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger me-2"
                    data-bs-toggle="modal"
                    data-bs-target="#deleteModal"
                    @click="deleteTarget = product"
                  >
                    刪除
                  </button>
                  <button
                    type="button"
                    class="btn btn-primary"
                    @click="tempProduct = product"
                  >
                    查看細節
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
          <p>
            目前有 <span>{{ products.length }}</span> 項產品
          </p>
        </div>

        <div class="col-md-6">
          <h2>單一產品細節</h2>
          <div v-if="tempProduct">
            <h3 class="text-primary fw-bold">{{ tempProduct?.title }}</h3>
            <p>產品描述：{{ tempProduct?.description }}</p>
            <p class="text-secondary">
              產品價格：
              <del>{{ tempProduct?.origin_price }}</del>
              <span class="display-5 text-danger fw-bold">{{
                tempProduct?.price
              }}</span>
            </p>
            <img
              :src="tempProduct?.imageUrl"
              :alt="tempProduct?.title"
              class="img-fluid"
            />
          </div>
          <div class="text-secondary" v-if="!tempProduct">
            請選擇一個商品查看
          </div>
        </div>
      </div>
      <!-- 新增/編輯產品的模態框 -->
      <div
        ref="editModalRef"
        class="modal fade"
        id="editModal"
        tabindex="-1"
        aria-labelledby="editModalLabel"
        aria-hidden="true"
      >
        <div class="modal-dialog">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title" id="editModalLabel">
                {{ editProduct.id ? "編輯產品" : "新增產品" }}
              </h5>
              <button
                type="button"
                class="btn-close"
                data-bs-dismiss="modal"
                aria-label="Close"
              ></button>
            </div>
            <div class="modal-body">
              <form id="productForm" @submit.prevent="handleSave">
                <div class="mb-3">
                  <label for="title" class="form-label">產品名稱：</label>
                  <input
                    type="text"
                    class="form-control"
                    id="title"
                    v-model="editProduct.title"
                    required
                  />
                </div>
                <div class="mb-3">
                  <label for="category" class="form-label">分類：</label>
                  <input
                    type="text"
                    class="form-control"
                    id="category"
                    v-model="editProduct.category"
                    required
                  />
                </div>
                <div class="mb-3">
                  <label for="unit" class="form-label">單位：</label>
                  <input
                    type="text"
                    class="form-control"
                    id="unit"
                    v-model="editProduct.unit"
                    required
                  />
                </div>
                <div class="mb-3">
                  <label for="description" class="form-label">產品描述：</label>
                  <textarea
                    class="form-control"
                    id="description"
                    v-model="editProduct.description"
                    required
                  ></textarea>
                </div>
                <div class="mb-3">
                  <label for="origin_price" class="form-label">原價：</label>
                  <input
                    type="number"
                    class="form-control"
                    id="origin_price"
                    v-model.number="editProduct.origin_price"
                    min="0"
                    required
                  />
                </div>
                <div class="mb-3">
                  <label for="price" class="form-label">售價：</label>
                  <input
                    type="number"
                    class="form-control"
                    id="price"
                    v-model.number="editProduct.price"
                    min="0"
                    required
                  />
                </div>
                <div class="mb-3">
                  <label for="imageUrl" class="form-label">圖片網址：</label>
                  <input
                    type="text"
                    class="form-control"
                    id="imageUrl"
                    v-model="editProduct.imageUrl"
                    required
                  />
                </div>
                <div class="form-check">
                  <input
                    type="checkbox"
                    class="form-check-input"
                    id="is_enabled"
                    v-model="editProduct.is_enabled"
                    :true-value="1"
                    :false-value="0"
                  />
                  <label for="is_enabled" class="form-check-label">是否啟用</label>
                </div>
              </form>
            </div>
            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-secondary"
                data-bs-dismiss="modal"
              >
                取消
              </button>
              <button type="submit" form="productForm" class="btn btn-primary">
                儲存
              </button>
            </div>
          </div>
        </div>
      </div>
      <!-- 刪除產品的Modal -->
      <div
        ref="deleteModalRef"
        class="modal fade"
        id="deleteModal"
        tabindex="-1"
        aria-labelledby="deleteModalLabel"
        aria-hidden="true"
      >
        <div class="modal-dialog">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title" id="deleteModalLabel">刪除產品</h5>
              <button
                type="button"
                class="btn-close"
                data-bs-dismiss="modal"
                aria-label="Close"
              ></button>
            </div>
            <div class="modal-body">
              確定要刪除「{{ deleteTarget?.title }}」嗎？刪除後無法復原。
            </div>
            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-secondary"
                data-bs-dismiss="modal"
              >
                取消
              </button>
              <button type="button" class="btn btn-danger" @click="handleDelete">
                確認刪除
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div v-else>
    <div class="container">
      <form id="form" class="form-signin col-6 mx-auto">
        <h1 class="text-center">請登入</h1>
        <div class="mb-3">
          <label for="username" class="form-label">電子郵件：</label>
          <input
            type="email"
            class="form-control"
            id="username"
            placeholder="請輸入電子郵件"
            v-model.trim="username"
            required
          />
        </div>
        <div class="mb-3">
          <label for="password" class="form-label">密碼：</label>
          <input
            type="password"
            class="form-control"
            id="password"
            placeholder="請輸入密碼"
            v-model.trim="password"
            required
          />
        </div>
        <button
          type="submit"
          class="btn btn-primary"
          @click.prevent="handleSubmit()"
        >
          登入
        </button>
      </form>
    </div>
  </div>
</template>
