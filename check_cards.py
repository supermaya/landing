import requests

# Firebase REST API로 Firestore 데이터 조회
project_id = "vr-stepmaster"
url = f"https://firestore.googleapis.com/v1/projects/{project_id}/databases/(default)/documents/settings/contentCards"

try:
    res = requests.get(url, timeout=10)
    print(f"Status: {res.status_code}")
    data = res.json()
    
    if 'fields' in data:
        cards_field = data['fields'].get('cards', {})
        cards = cards_field.get('arrayValue', {}).get('values', [])
        
        print(f"\n총 {len(cards)}개 카드:")
        for i, card in enumerate(cards):
            fields = card.get('mapValue', {}).get('fields', {})
            title = fields.get('title', {}).get('stringValue', 'N/A')
            image_url = fields.get('imageUrl', {}).get('stringValue', 'N/A')
            print(f"\n[{i+1}] {title}")
            print(f"    imageUrl: {image_url}")
    else:
        print("데이터 없음:", data)
except Exception as e:
    print(f"Error: {e}")
