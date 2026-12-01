# Opinet API 상표 필드 정정

첨부된 `Opinet_API_Free` 문서의 주유소 상세정보(`detailById.do`) 항목에는 상표 필드가 `POLL_DIV_CD`로 표기되어 있습니다.

실제 JSON 응답에서는 다음 필드명을 사용합니다.

```json
{
  "POLL_DIV_CO": "SKE"
}
```

따라서 이 프로젝트의 수집 코드는 `POLL_DIV_CO`를 우선 사용하고, 과거·호환 응답을 위해 `POLL_DIV_CD`를 보조 필드로 처리합니다.

## 상표코드 매핑

- `SKE`: SK에너지
- `GSC`: GS칼텍스
- `HDO`: HD현대오일뱅크
- `SOL`: S-OIL
- `RTO`: 알뜰주유소
- `RTX`: 알뜰(EX)

## 확인 기준

- API: `https://www.opinet.co.kr/api/detailById.do`
- 테스트 주유소 ID: `A0004356`
- 주유소명: 미래주유소
- 실제 응답 상표코드: `SKE`
