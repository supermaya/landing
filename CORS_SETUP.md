# CORS Setup Guide for VR App Domain Requests

This guide explains how to configure CORS (Cross-Origin Resource Sharing) for the StepMaster landing page to allow requests from VR app domains.

## What has been configured

### 1. Firebase Hosting CORS Headers (firebase.json)

The `firebase.json` file has been updated to include CORS headers for all resources:

```json
"hosting": {
  "headers": [
    {
      "source": "**",
      "headers": [
        {
          "key": "Access-Control-Allow-Origin",
          "value": "*"
        },
        {
          "key": "Access-Control-Allow-Methods",
          "value": "GET, POST, PUT, DELETE, OPTIONS"
        },
        {
          "key": "Access-Control-Allow-Headers",
          "value": "Content-Type, Authorization, X-Requested-With"
        },
        {
          "key": "Access-Control-Max-Age",
          "value": "3600"
        }
      ]
    }
  ]
}
```

**Note:** The `Access-Control-Allow-Origin: *` allows all domains. For production, consider restricting to specific VR app domains:

```json
"value": "https://your-vr-app-domain.com"
```

### 2. Cloud Storage CORS Configuration (cors.json)

A `cors.json` file has been created for Firebase Cloud Storage:

```json
[
  {
    "origin": ["*"],
    "method": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    "responseHeader": ["Content-Type", "Authorization", "X-Requested-With"],
    "maxAgeSeconds": 3600
  }
]
```

## Deployment Steps

### Step 1: Deploy Firebase Hosting

```bash
firebase deploy --only hosting
```

This will apply the CORS headers configured in `firebase.json`.

### Step 2: Apply Cloud Storage CORS Configuration

If you're using Firebase Cloud Storage, apply the CORS configuration:

```bash
# For default bucket
gsutil cors set cors.json gs://vr-stepmaster.appspot.com

# Or using Firebase CLI
firebase storage:configure:cors cors.json
```

Replace `vr-stepmaster.appspot.com` with your actual storage bucket name.

### Step 3: Verify CORS Configuration

Test CORS from your VR app or use curl:

```bash
# Test from command line
curl -H "Origin: https://your-vr-app-domain.com" \
     -H "Access-Control-Request-Method: GET" \
     -H "Access-Control-Request-Headers: Content-Type" \
     -X OPTIONS \
     https://vr-stepmaster.web.app

# Check response headers
curl -I -H "Origin: https://your-vr-app-domain.com" \
     https://vr-stepmaster.web.app
```

Expected response headers:
```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With
```

## Security Considerations

### 1. Restrict Origins (Recommended for Production)

Instead of allowing all origins (`*`), specify your VR app domains:

**firebase.json:**
```json
{
  "key": "Access-Control-Allow-Origin",
  "value": "https://vr-app.metamotion.io"
}
```

**cors.json:**
```json
{
  "origin": ["https://vr-app.metamotion.io", "https://vr-app-staging.metamotion.io"]
}
```

### 2. Limit Methods

Only allow necessary HTTP methods:

```json
{
  "key": "Access-Control-Allow-Methods",
  "value": "GET, POST"
}
```

### 3. Review Firestore Security Rules

Ensure your `firestore.rules` properly restricts access:

```javascript
rules_version = "2";
service cloud.firestore {
  match /databases/{database}/documents {
    // Only allow authenticated users
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;

      match /coupons/{couponCode} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}
```

## Troubleshooting

### CORS errors still occurring?

1. **Clear browser cache** or test in incognito mode
2. **Verify deployment**: Check Firebase Console → Hosting to ensure latest version is deployed
3. **Check browser console**: Look for specific CORS error messages
4. **Verify origin**: Ensure the VR app is sending the correct `Origin` header

### Common Issues

**Issue:** "No 'Access-Control-Allow-Origin' header"
- **Solution:** Ensure `firebase deploy --only hosting` completed successfully

**Issue:** CORS working locally but not in production
- **Solution:** Firebase emulators may have different CORS behavior. Always test in production environment.

**Issue:** Preflight (OPTIONS) requests failing
- **Solution:** Ensure your backend/functions handle OPTIONS requests correctly

## Testing from VR App

Example JavaScript code to test from VR app:

```javascript
// Test fetch from VR app
fetch('https://vr-stepmaster.web.app/api/endpoint', {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + userToken
  }
})
.then(response => response.json())
.then(data => console.log('Success:', data))
.catch(error => console.error('CORS Error:', error));
```

## Additional Resources

- [Firebase Hosting Headers Documentation](https://firebase.google.com/docs/hosting/full-config#headers)
- [Google Cloud Storage CORS Configuration](https://cloud.google.com/storage/docs/cross-origin)
- [MDN CORS Guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS)

## Support

If you continue to experience CORS issues, check:
1. Firebase Console logs
2. Browser network tab for failed requests
3. Ensure VR app domain is whitelisted in Firebase Authentication
