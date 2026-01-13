# 简易记账本 - 全栈版

一个vibecoding实现的记账应用 使用 React + Express + Prisma + SQLite 构建。

## 技术栈

### 前端
- React 18 + TypeScript
- Vite (构建工具)
- TailwindCSS (样式)
- React Query (数据请求)
- Zustand (状态管理)
- React Router (路由)

### 后端
- Node.js + Express
- TypeScript
- Prisma (ORM)
- SQLite (数据库)
- JWT (身份认证)
- Zod (数据验证)

## 快速开始

### 1. 安装依赖

```bash
# 进入项目目录
cd expense-tracker-fullstack

# 安装根目录依赖
npm install

# 安装 API 依赖
cd apps/api
npm install

# 安装 Web 依赖
cd ../web
npm install
```

### 2. 初始化数据库

```bash
cd apps/api

# 生成 Prisma Client
npx prisma generate

# 创建数据库并应用 schema
npx prisma db push

# (可选) 填充默认类别数据
npx prisma db seed
```

### 3. 启动开发服务器

```bash
# 在项目根目录
cd expense-tracker-fullstack

# 同时启动前后端
npm run dev

# 或者分别启动
npm run dev:api   # 后端 http://localhost:3001
npm run dev:web   # 前端 http://localhost:5173
```

### 4. 访问应用

打开浏览器访问 http://localhost:5173

## 项目结构

```
expense-tracker-fullstack/
├── apps/
│   ├── api/                 # 后端 API
│   │   ├── prisma/          # 数据库 schema
│   │   └── src/
│   │       ├── routes/      # API 路由
│   │       ├── middlewares/ # 中间件
│   │       └── lib/         # 工具库
│   │
│   └── web/                 # 前端应用
│       └── src/
│           ├── pages/       # 页面组件
│           ├── stores/      # 状态管理
│           └── lib/         # API 封装
│
├── package.json             # 根配置
└── README.md
```

## API 端点

### 认证
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/me` - 获取当前用户

### 交易
- `GET /api/transactions` - 获取交易列表
- `POST /api/transactions` - 创建交易
- `DELETE /api/transactions/:id` - 删除交易

### 类别
- `GET /api/categories` - 获取类别列表

### 统计
- `GET /api/statistics/summary` - 获取总览统计
- `GET /api/statistics/category` - 获取分类统计

## 功能特性

- ✅ 用户注册/登录
- ✅ JWT 身份认证
- ✅ 添加收入/支出记录
- ✅ 查看交易列表
- ✅ 删除交易记录
- ✅ 按类别筛选
- ✅ 余额统计
- ✅ 响应式设计

## 开发说明

### 数据库管理

```bash
# 查看数据库
npx prisma studio

# 重置数据库
npx prisma db push --force-reset
```

### 环境变量

后端环境变量 (`apps/api/.env`):
```
DATABASE_URL="file:./dev.db"
JWT_SECRET="your-secret-key"
PORT=3001
```
