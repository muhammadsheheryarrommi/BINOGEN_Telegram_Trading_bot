# Partners API Documentation

## Web API

### Partner Authentication API

Аутентификация партнёров с использованием токенов (access + refresh).  
Базовый URL: `https://partners-po.com/partner-api/partner-auth`

#### 1. Авторизация партнёра

**URL:** `/login`  
**Method:** `POST`  
**Description:** Аутентификация партнёра по email и паролю. Возвращает пару токенов для доступа.

**Request Body (JSON):**
```json
{
  "email": "partner@example.com",
  "password": "secret"
}
```

**Response (200 OK):**
```json
{
  "access_token": "eyJ0eXAiOiJKV1QiLCJhbGciOi...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

**Возможные ошибки:**
- 401 Unauthorized – Invalid credentials
- 400 Bad Request – Validation failed / Invalid JSON
- 500 Internal Server Error – Authentication failed


#### 2. Обновление access токена

**URL:** `/refresh`  
**Method:** `POST`  
**Description:** Обновление токенов на основе `refresh_token`.

**Request Body (JSON):**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response (200 OK):**
```json
{
  "access_token": "eyJ0eXAiOiJKV1QiLCJhbGciOi...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

**Возможные ошибки:**
- 401 Unauthorized – Invalid refresh token
- 400 Bad Request – Validation failed
- 500 Internal Server Error – Invalid refresh token


### User Authentication API (Partner Context)

Аутентификация и регистрация пользователей под конкретным партнёром.  
Все запросы требуют предварительной авторизации партнёра (заголовок `Authorization: Bearer <partner_token>`).  
Базовый URL: `https://partners-po.com/partner-api/user-auth`

#### 1. Регистрация пользователя

**URL:** `/register`  
**Method:** `POST`  
**Authorization:** Партнёрский access token  
**Description:** Регистрирует нового пользователя под текущим партнёром и возвращает токены.

**Request Body (JSON):**
```json
{
  "email": "user@example.com",
  "password": "secret",
  "utm_source": "affiliate",
  "utm_campaign": "campaign_name",
  "utm_medium": "medium_type",
  "utm_term": "term_value",
  "utm_content": "content_value"
}
```

**Опциональные поля:**
- `utm_source`: Источник трафика (по умолчанию `affiliate`).
- `utm_campaign`: Название кампании (по умолчанию `ref_uid` партнёра).
- `utm_medium`: Тип трафика (по умолчанию `sr`).
- `utm_term`: Ключевое слово (опционально).
- `utm_content`: Содержание объявления (опционально).

**Response (200 OK):**
```json
{
  "access_token": "...",
  "refresh_token": "...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "user": {
    "user_id": 1234,
    "email": "user@example.com",
    "country": "AE",
    "nickname": "Unknown client",
    "is_verified": false,
    "restrictions": {
        "is_islamic_account": false,
        "can_trade": true,
        "assets_disabled": {
            "otc": false,
            "market": false,
            "list": []
        }
    },
    "avatar": "avatar_url"
  }
}
```


#### 2. Логин пользователя

**URL:** `/login`  
**Method:** `POST`  
**Authorization:** Партнёрский access token  
**Description:** Аутентификация пользователя. Возможна проверка 2FA.

**Request Body (JSON):**
```json
{
  "email": "user@example.com",
  "password": "secret"
}
```

**Response:**  
Если требуется 2FA:
```json
{
  "requires_2fa": true
}
```

Если 2FA не требуется:
```json
{
  "access_token": "...",
  "refresh_token": "...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "user": {
    "user_id": 1234,
    "email": "user@example.com",
    "country": "AE",
    "nickname": "Nickname",
    "is_verified": true,
    "restrictions": {
      "is_islamic_account": false,
      "can_trade": true,
      "assets_disabled": {
          "otc": false,
          "market": false,
          "list": []
      }
    },
    "avatar": "avatar_url"
  }
}
```

Описание полей ограничений (`restrictions`):
- `is_islamic_account`: Булево значение, указывающее, является ли счёт исламским.
- `can_trade`: Булево значение, указывающее, разрешена ли торговля для пользователя.
- `assets_disabled`: Объект, содержащий информацию о заблокированных активах:
  - `otc`: Булево значение, указывающее, заблокирована ли торговля внебиржевыми активами (OTC).
  - `market`: Булево значение, указывающее, заблокирована ли торговля рыночными активами.
  - `list`: Массив строк, содержащий конкретные активы, которые заблокированы для пользователя.


#### 3. Google Sign-In (нативный)

**URL:** `/google-login`  
**Method:** `POST`  
**Authorization:** Партнёрский access token  
**Description:** Нативная авторизация через Google. Если пользователь уже существует, выполняется логин. Если пользователя нет, выполняется регистрация под текущим партнёром.

**Request Body (JSON):**
```json
{
  "id_token": "eyJhbGciOiJSUzI1NiIsImtpZCI6Ij...",
  "utm_source": "affiliate",
  "utm_campaign": "campaign_name",
  "utm_medium": "medium_type",
  "utm_term": "term_value",
  "utm_content": "content_value"
}
```

**Обязательные поля:**
- `id_token`: Google ID token, полученный на клиенте после успешного Google Sign-In.

**Опциональные поля:**
- `utm_source`: Источник трафика (по умолчанию `affiliate`).
- `utm_campaign`: Название кампании (по умолчанию `ref_uid` партнёра).
- `utm_medium`: Тип трафика (по умолчанию `sr`).
- `utm_term`: Ключевое слово (опционально).
- `utm_content`: Содержание объявления (опционально).



**Response (200 OK):**
```json
{
  "access_token": "...",
  "refresh_token": "...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "user": {
    "user_id": 1234,
    "email": "user@example.com",
    "country": "AE",
    "nickname": "Nickname",
    "is_verified": true,
    "restrictions": {
      "is_islamic_account": false,
      "can_trade": true,
      "assets_disabled": {
        "otc": false,
        "market": false,
        "list": []
      }
    }
  },
  "avatar": "avatar_url"
}
```

#### 4. Подтверждение 2FA

**URL:** `/confirm-2fa`  
**Method:** `POST`  
**Authorization:** Партнёрский access token  
**Description:** Подтверждает 2FA-код и возвращает токены.

**Request Body (JSON):**
```json
{
  "email": "user@example.com",
  "password": "secret",
  "2fa_code": "123456"
}
```

**Response:**
```json
{
  "access_token": "...",
  "refresh_token": "...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "user": {
    "user_id": 1234,
    "email": "user@example.com"
  }
}
```


#### 5. Обновление токена пользователя

**URL:** `/refresh`  
**Method:** `POST`  
**Description:** Обновляет токены по `refresh_token`.

**Request Body (JSON):**
```json
{
  "refresh_token": "..."
}
```

**Response:**
```json
{
  "access_token": "...",
  "refresh_token": "...",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

#### 6. Восстановление пароля пользователя

**URL:** `/password-recovery`  
**Method:** `POST`  
**Description:** Отправляет письмо на смену пароля.

**Request Body (JSON):**
```json
{
  "email": "..."
}
```
**Response (200 OK):**
```json
{
  "status": true,
}
```
### User Methods API (Authorized User)

Методы работы с авторизованным пользователем.  
Все запросы требуют access токен пользователя (заголовок `Authorization: Bearer <user_token>`).  
Базовый URL: `https://partners-po.com/partner-api/user`

#### 1. Получение баланса пользователя

**URL:** `/balances`  
**Method:** `GET`  
**Authorization:** Пользовательский access token  
**Description:** Возвращает балансы по реальному и демо-счету пользователя.

**Response (200 OK):**
```json
{
  "balances": {
    "real": {
      "login": "123456",
      "balance": 1234.56,
      "currency": "USD",
      "uid": 9876
    },
    "demo": {
      "balance": 50000,
      "currency": "USD",
      "uid": 9876
    }
  }
}
```

**Возможные ошибки:**
- 403 Forbidden – Auth failed
- 404 Not Found – Get balance failed: Real account not found
- 500 Internal Server Error – Get balance failed


#### 2. Получение deeplink на депозит

**URL:** `/get-deposit-link`  
**Method:** `GET`  
**Authorization:** Пользовательский access token  
**Description:** Генерирует deeplink на страницу пополнения. Можно передавать промокод через query-параметр `code`.

**Опциональные GET параметры:**
- `code`: промокод для применения при депозите
- `amount`: сумма депозита по умолчанию
- `hide_crypto`: скрыть крипто-методы пополнения (достаточно передать параметр в query, значение не важно)

**Пример запроса с промокодом и `hide_crypto`:**
```http
GET /get-deposit-link?code=WELCOME100&amount=100&hide_crypto=1
Authorization: Bearer <user_token>
```

**Response:**
```json
{
  "link": "https://partners-po.com/deposit?token=..."
}
```


#### 3. Получение deeplink на вывод средств

**URL:** `/get-withdrawal-link`  
**Method:** `GET`  
**Authorization:** Пользовательский access token  
**Description:** Генерирует deeplink на страницу вывода средств.

**Response:**
```json
{
  "link": "https://partners-po.com/withdrawal?token=..."
}
```


### Примечания по Web API

- Все ответы — в формате `application/json`.
- Все запросы, кроме `/refresh`, требуют заголовка авторизации с access токеном партнёра.
- Для доступа к защищённым эндпоинтам используйте `Authorization: Bearer <user_token>`.

**Формат ошибок (Error format):**
```json
{
  "error": {
    "message": "Authentication failed: Invalid credentials",
    "details": {
      "...": "optional"
    }
  }
}
```


## WebSocket API

### Подключение

**URL WebSocket:** `https://ws.partners-po.com/socket.io/`  
Подключение к WebSocket серверу осуществляется с использованием клиентской библиотеки Socket.IO.

## Аутентификация

### Событие: `user.auth`
**Тип:** emit  
**Описание:** Аутентификация пользователя в Partners API  
**Данные:**
```json
{
  "uid": 1457729,
  "token": "CLIENT_JWT_ACCESS_TOKEN"
}
```
**Параметры:**
- `uid`: ID пользователя
- `token`: JWT access токен клиента для аутентификации

### Событие: `user.auth.success`
**Тип:** listen  
**Описание:** Аутентификация прошла успешно  
**Данные:** `null`  
**Пример ответа:**
```json
null
```

### Событие: `user.auth.error`
**Тип:** listen  
**Описание:** Ошибка аутентификации  
**Данные:** Объект с сообщением об ошибке  
**Пример ответа:**
```json
{
  "message": "Invalid token"
}
```

## Данные пользователя

### Событие: `user.initial_data`
**Тип:** listen  
**Описание:** Начальные данные пользователя, отправляемые после успешной аутентификации  
**Данные:** Buffer с информацией об аккаунтах пользователя (демо и реальный)  
**Примечание:** Ответ отправляется в виде Buffer и требует декодирования  
**Пример ответа (после декодирования):**
```json
{
  "userId": 123456,
  "real": {
    "login": 654321,
    "uid": 123456,
    "currency": "USD",
    "balance": 2852.92,
    "minTradeAmount": 1,
    "maxTradeAmount": 20000,
    "userLevel": 5,
    "payoutIncrease": 8,
    "payoutMax": 92
  },
  "demo": {
    "uid": 123456,
    "currency": "USD",
    "balance": 53607.13,
    "minTradeAmount": 1,
    "maxTradeAmount": 2000
  }
}
```
**Дополнительные поля для реального счёта:**
- `userLevel`: Уровень пользователя
- `payoutIncrease`: Увеличение процента выплаты
- `payoutMax`: Максимальный процент выплаты

### Событие: `user.disconnect_token_expired`
**Тип:** listen  
**Описание:** Токен истёк, клиент должен отключиться  
**Данные:** Отсутствуют

## Активы

### Событие: `common.assets_list`
**Тип:** listen  
**Описание:** Список доступных торговых активов  
**Данные:** Buffer с массивом доступных для торговли активов  
**Примечание:** Ответ отправляется в виде Buffer и требует декодирования  
**Пример ответа (после декодирования, показаны первые 3 актива):**
```json
[
  {
    "id": 170,
    "symbol": "#AAPL_otc",
    "label": "Apple OTC",
    "type": "stock",
    "digits": 3,
    "payout": 85,
    "max_payout": 92,
    "min_timeframe": 5,
    "max_timeframe": 14400,
    "scheduled_until": 0
  },
  {
    "id": 66,
    "symbol": "EURUSD_otc",
    "label": "EUR/USD OTC",
    "type": "currency",
    "digits": 5,
    "payout": 92,
    "max_payout": 92,
    "min_timeframe": 5,
    "max_timeframe": 14400,
    "scheduled_until": 0
  },
  {
    "id": 484,
    "symbol": "BTCUSD_otc",
    "label": "Bitcoin OTC",
    "type": "cryptocurrency",
    "digits": 3,
    "payout": 92,
    "max_payout": 92,
    "min_timeframe": 5,
    "max_timeframe": 300,
    "scheduled_until": 0
  }
  // ... и другие активы
]
```
**Поля актива:**
- `id`: Уникальный идентификатор актива
- `symbol`: Символ актива для торговли
- `label`: Отображаемое название актива
- `type`: Тип актива (stock, currency, cryptocurrency, commodity, index)
- `digits`: Количество знаков после запятой
- `payout`: Процент выплаты
- `max_payout`: Максимальный процент выплаты
- `min_timeframe`: Минимальное время сделки в секундах
- `max_timeframe`: Максимальное время сделки в секундах
- `scheduled_until`: Временная метка планового отключения (0 = без ограничений)

## Демо-торговля

### Событие: `user.demo.open_trade`
**Тип:** emit  
**Описание:** Открытие новой демо-сделки  
**Данные:**
```json
{
  "asset": "EURUSD_otc",
  "amount": 200,
  "action": "call",
  "time": 5
}
```
**Параметры:**
- `asset`: Символ торговой пары
- `amount`: Сумма сделки
- `action`: Направление сделки ("call" или "put")
- `time`: Продолжительность сделки в минутах

### Событие: `user.demo.open_trade.success`
**Тип:** listen  
**Описание:** Демо-сделка успешно открыта  
**Данные:** Buffer с деталями сделки  
**Пример ответа (после декодирования):**
```json
{
  "id": "73a46314-8bb7-4fb2-a722-7c5ab2793f90",
  "openTimestamp": 1753448136,
  "openMs": 45,
  "closeTimestamp": 1753448141,
  "uid": 123456,
  "amount": 200,
  "profit": 184,
  "payout": 92,
  "openPrice": 1.14585,
  "closePrice": 0,
  "command": 0,
  "asset": "EURUSD_otc",
  "currency": "USD",
  "login": 123456
}
```
**Поля ответа:**
- `id`: Уникальный идентификатор сделки
- `openTimestamp`: Временная метка открытия сделки
- `openMs`: Миллисекунды открытия
- `closeTimestamp`: Временная метка закрытия сделки
- `uid`: ID пользователя
- `amount`: Сумма сделки
- `profit`: Потенциальная прибыль по сделке
- `payout`: Процент выплаты
- `openPrice`: Цена открытия
- `closePrice`: Цена закрытия (0 при открытии)
- `command`: Направление сделки (0 = call, 1 = put)
- `asset`: Символ актива
- `currency`: Валюта счёта
- `login`: Логин демо-счёта (совпадает с uid для демо)

### Событие: `user.demo.open_trade.fail`
**Тип:** listen  
**Описание:** Ошибка открытия демо-сделки  
**Данные:** Buffer с деталями ошибки

### Событие: `user.demo.close_trade.success`
**Тип:** listen  
**Описание:** Демо-сделка успешно закрыта  
**Данные:** Buffer с результатом сделки и обновлённым балансом  
**Пример ответа (после декодирования):**
```json
{
  "trades": [
    {
      "id": "3184e07d-b594-4f30-9184-490439b0ede1",
      "openTimestamp": 1753448177,
      "openMs": 737,
      "closeTimestamp": 1753448182,
      "closeMs": 255,
      "uid": 123456,
      "amount": 200,
      "profit": 184,
      "payout": 92,
      "openPrice": 1.14561,
      "closePrice": 1.14577,
      "action": "call",
      "asset": "EURUSD_otc"
    }
  ]
}
```
**Поля ответа:**
- `trades`: Массив закрытых сделок
    - `id`: Уникальный идентификатор сделки
    - `openTimestamp`: Временная метка открытия сделки
    - `openMs`: Миллисекунды открытия
    - `closeTimestamp`: Временная метка закрытия сделки
    - `closeMs`: Миллисекунды закрытия
    - `uid`: ID пользователя
    - `amount`: Сумма сделки
    - `profit`: Прибыль по сделке
    - `payout`: Процент выплаты
    - `openPrice`: Цена открытия
    - `closePrice`: Цена закрытия
    - `action`: Направление сделки ("call" или "put")
    - `asset`: Символ актива

### Событие: `user.demo.update_balance`
**Тип:** listen  
**Описание:** Обновление баланса демо-счёта  
**Данные:** Buffer с информацией о новом балансе  
**Пример ответа (после декодирования):**
```json
{
  "uid": 123456,
  "balance": 52351.13
}
```
**Поля ответа:**
- `uid`: ID пользователя
- `balance`: Новый баланс демо-счёта

## Реальная торговля

### Событие: `user.real.open_trade`
**Тип:** emit  
**Описание:** Открытие новой сделки на реальные деньги  
**Данные:**
```json
{
  "asset": "AEDCNY_otc",
  "amount": 2,
  "action": "call",
  "time": 7,
  "login": "user_real_login"
}
```
**Параметры:**
- `asset`: Символ торговой пары
- `amount`: Сумма сделки
- `action`: Направление сделки ("call" или "put")
- `time`: Продолжительность сделки в минутах
- `login`: Логин реального счёта пользователя (получается из `userData.real.login` в событии `user.initial_data`)

### Событие: `user.real.open_trade.success`
**Тип:** listen  
**Описание:** Реальная сделка успешно открыта  
**Данные:** Buffer с деталями сделки  
**Пример ответа (после декодирования):**
```json
{
  "id": "e513d27e-bf9e-4c0a-8916-5265a92df32e",
  "openTimestamp": 1753447788,
  "openMs": 604,
  "closeTimestamp": 1753447795,
  "uid": 123456,
  "amount": 2,
  "profit": 1.84,
  "payout": 92,
  "openPrice": 1.92503,
  "closePrice": 0,
  "command": 0,
  "asset": "AEDCNY_otc",
  "currency": "USD",
  "login": 654321
}
```
**Поля ответа:**
- `id`: Уникальный идентификатор сделки
- `openTimestamp`: Временная метка открытия сделки
- `openMs`: Миллисекунды открытия
- `closeTimestamp`: Временная метка закрытия сделки
- `uid`: ID пользователя
- `amount`: Сумма сделки
- `profit`: Прибыль по сделке
- `payout`: Процент выплаты
- `openPrice`: Цена открытия
- `closePrice`: Цена закрытия (0 при открытии)
- `command`: Направление сделки (0 = call, 1 = put)
- `asset`: Символ актива
- `currency`: Валюта счёта
- `login`: Логин реального счёта

### Событие: `user.real.open_trade.fail`
**Тип:** listen  
**Описание:** Ошибка открытия реальной сделки  
**Данные:** Buffer с деталями ошибки

### Событие: `user.real.close_trade.success`
**Тип:** listen  
**Описание:** Реальная сделка успешно закрыта  
**Данные:** Buffer с результатом сделки и обновлённым балансом  
**Пример ответа (после декодирования):**
```json
{
  "trades": [
    {
      "id": "e513d27e-bf9e-4c0a-8916-5265a92df32e",
      "openTimestamp": 1753447788,
      "openMs": 604,
      "closeTimestamp": 1753447795,
      "closeMs": 78,
      "uid": 123456,
      "amount": 2,
      "profit": 1.84,
      "payout": 92,
      "openPrice": 1.92503,
      "closePrice": 1.92509,
      "action": "call",
      "asset": "AEDCNY_otc"
    }
  ]
}
```
**Поля ответа:**
- `trades`: Массив закрытых сделок
    - `id`: Уникальный идентификатор сделки
    - `openTimestamp`: Временная метка открытия сделки
    - `openMs`: Миллисекунды открытия
    - `closeTimestamp`: Временная метка закрытия сделки
    - `closeMs`: Миллисекунды закрытия
    - `uid`: ID пользователя
    - `amount`: Сумма сделки
    - `profit`: Прибыль по сделке
    - `payout`: Процент выплаты
    - `openPrice`: Цена открытия
    - `closePrice`: Цена закрытия
    - `action`: Направление сделки ("call" или "put")
    - `asset`: Символ актива

### Событие: `user.real.update_balance`
**Тип:** listen  
**Описание:** Обновление баланса реального счёта  
**Данные:** Buffer с информацией о новом балансе  
**Пример ответа (после декодирования):**
```json
{
  "uid": 123456,
  "login": 654321,
  "isDemo": 0,
  "balance": 2841.88
}
```
**Поля ответа:**
- `uid`: ID пользователя
- `login`: Логин реального счёта
- `isDemo`: Тип счёта (0 = реальный, 1 = демо)
- `balance`: Новый баланс счёта

## События подключения

### Событие: `connect`
**Тип:** listen (системное событие Socket.IO)  
**Описание:** Успешное подключение к WebSocket серверу

### Событие: `disconnect`
**Тип:** listen (системное событие Socket.IO)  
**Описание:** Отключение от WebSocket сервера

## Формат данных

Ответы сервера, содержащие данные, отправляются в виде Buffer. Для работы с ними необходимо:

1. Декодировать Buffer в строку UTF-8
2. Распарсить полученную строку как JSON

## Пример использования

```javascript
const socket = io('https://ws.partners-po.com/socket.io/');

// Аутентификация после подключения
socket.on('connect', () => {
    socket.emit('user.auth', { 
        uid: userId, 
        token: 'CLIENT_JWT_ACCESS_TOKEN' 
    });
});

// Обработка начальных данных
socket.on('user.initial_data', (buffer) => {
    // Декодируйте Buffer в JSON для получения данных пользователя
    // userData содержит информацию о демо и реальном счетах
    // Доступ к логину реального счёта: userData.real.login
});

// Открытие демо-сделки
socket.emit('user.demo.open_trade', {
    asset: "EURUSD_otc",
    amount: 100,
    action: "call",
    time: 5
});

// Открытие реальной сделки (используя логин из initial_data)
socket.emit('user.real.open_trade', {
    asset: "EURUSD_otc",
    amount: 10,
    action: "put",
    time: 5,
    login: userData.real.login  // Обязательно для реальных сделок
});

// Обработка успешного открытия сделки
socket.on('user.demo.open_trade.success', (buffer) => {
    // Декодируйте Buffer в JSON для получения данных о сделке
});
```

## Примечания

1. Все ответы сервера, содержащие данные, отправляются в виде Buffer и требуют декодирования в JSON
2. Аутентификация обязательна перед использованием любого функционала торговли
3. Реальная торговля требует указания логина реального счёта пользователя в данных сделки
4. Соединение использует протокол Socket.IO для WebSocket коммуникации
