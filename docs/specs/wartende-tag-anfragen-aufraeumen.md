# Eine wartende Tag-Anfrage wird nach einer Frist vom Backend abgebrochen (TA-13)

<!--
Übergabedatei der Agenten-Pipeline (docs/aufgaben.md, „Agenten-Pipeline“): eine Datei pro Aufgabe, angelegt von der
Rolle Spec als Kopie dieser Vorlage – docs/specs/<kurzname>.md, Kurzname auf Deutsch in kebab-case
(r6-lesegeraete-namen-eindeutig.md). Sie liegt auf dem Branch der Aufgabe und wird nach dem Merge gelöscht.

- Jede Rolle schreibt nur ihren eigenen Abschnitt; die Abschnitte davor liest sie, ändert sie aber nicht.
- Was eine Rolle wissen muss, steht in dieser Datei – nicht im Chat-Verlauf.
- Eine Frage, die erst später auftaucht (das Backend findet einen Widerspruch zur Spec), kommt unter „Offene Fragen“
  im eigenen Abschnitt – und die Rolle hält an, statt zu raten.
- Nur Piotr beantwortet Fragen und gibt frei.
- Die Kommentare dieser Vorlage dürfen stehen bleiben.
-->

- **Quelle:** `docs/aufgaben.md`, Abschnitt „Backend-Funktionen für das Portal“ → „RFID-Tag-Zuweisung“, Zeile
  „Wartende Anfragen aufräumen“ (Punkt 2 der dortigen Reihenfolge) – dritter Pilot der Agenten-Pipeline (Stufe 1);
  Vorgabe von Piotr: möglichst nur Backend, die Anzeige „noch N min“ gehört nicht dazu. Vorbild: „Anfrage abbrechen“
  (`docs/specs/rfid-tag-anfrage-abbrechen.md`, `docs/entscheidungen.md` „Abbrechen einer Tag-Anfrage“, 25.11.2026).
  Prototyp: `project/RfidAssignDialog.dc.html`, `project/RfidTags.dc.html` (kein Artboard für eine Frist)
- **Branch:** –
- **Stand:** Review fertig, Befunde behoben – wartet auf Merge

## 1. Spec

### Auftrag

<!-- Was soll sich ändern und warum – zwei, drei Sätze, aus Sicht der Werkstatt. -->

In der ganzen Werkstatt darf nur eine Tag-Anfrage auf das Lesegerät an der Theke warten (TA-3). Wird eine Anfrage
vergessen – der Dialog geschlossen, die Person gegangen –, blockiert sie jede weitere, bis jemand sie im Portal
abbricht (TA-10) oder einen Tag auflegt. Künftig bricht das Backend eine Anfrage, die länger als eine Frist wartet,
selbst ab – auf demselben Weg wie „Zuweisung abbrechen“; das Portal zeigt danach von selbst wieder „Kein RFID-Tag
zugewiesen“.

### Heute

<!-- Was es schon gibt: Regeln in den README der Aggregate, Endpunkte, Seiten und Dialoge im Portal, mit Pfaden. -->

**Backend** (Pfade ab `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`):

- `domain/rfid_tag_assignment/README.md`: TA-3 („Only one request (`WAITING_FOR_ASSIGNMENT`) may wait at a time – in
  the whole workshop“, `RfidTagAssignmentService.requestRfidTagAssignment()`,
  `RfidTagAssignmentAlreadyWaitingException`), TA-4 (ein Tag wird nur der wartenden Anfrage zugewiesen,
  `NoRfidTagAssignmentWaitingException`), TA-10 („A waiting request … can be cancelled – it is deleted without
  history“, `cancelRfidTagAssignment()`, genutzt von `RfidTagAssignmentCancel` und `CustomerDelete`), TA-12 (Theke).
  Höchste vergebene Id TA-12, TA-9 ist „Planned“; **TA-13 ist frei** – nie vergeben (`git log -S"TA-13"` leer).
  Lifecycle: `WAITING_FOR_ASSIGNMENT` → `ASSIGNED` → gelöscht beim Entfernen (Historie); `WAITING_FOR_ASSIGNMENT` →
  gelöscht beim Abbrechen (keine Historie). Events: `RFID_TAG_ASSIGNMENT_REQUESTED`, `RFID_TAG_ASSIGNMENT_CANCELLED`
  (Payload id, customerId), `RFID_TAG_ASSIGNED`, `RFID_TAG_UNASSIGNED`.
- **So sieht ein Abbruch heute aus** (das Vorbild): `RfidTagAssignmentService.cancelRfidTagAssignment(CustomerId)`
  sucht die Zuweisung der Person nur im Zustand „wartet“ (`findByCustomerId` + `isWaitingForAssignment`, sonst
  `NoRfidTagAssignmentWaitingException.forCustomer`, `409`), ruft den Befehl der Entity `RfidTagAssignment.cancel()`
  (Absicherung mit `IllegalStateException`, gibt `RFID_TAG_ASSIGNMENT_CANCELLED` aus
  `RfidTagAssignmentEventFactory.rfidTagAssignmentCancelled` zurück), `delete(assignment)`, Event in die Outbox,
  `log.info`. Use Case `use_case/RfidTagAssignmentCancel.process(CustomerId)`: Person laden (`404`), dann der Service;
  Endpunkt `PUT /rfid-tag-assignments/{customerId}/cancel`. `CustomerDelete` (C-4) ruft denselben Service-Befehl –
  **dasselbe Event für einen anderen Auslöser** gibt es also schon.
- `RfidTagAssignment` (Entity) **speichert keinen Zeitpunkt der Anfrage**: Felder `id`, `customerId`,
  `assignmentType`, `status`, `rfidTagId`, `assignmentDate` (erst beim Zuweisen, `Instant.now()`), `updatedAt`
  (`@Version`). Tabelle `schaffbar.rfid_tag_assignment` aus `V1__init.sql` (Spalten wie die Felder, `updated_at
  TIMESTAMP WITHOUT TIME ZONE`); letzte Migration `V9__unique_running_usages_and_open_sessions.sql`. Eine wartende
  Anfrage wird nie geändert – ihr `updatedAt` ist heute zufällig der Zeitpunkt der Anfrage (Frage 2).
- `RfidTagAssignmentRepository.findWaitingForAssignment()` – `findByStatus(WAITING_FOR_ASSIGNMENT)`, mehr als eine →
  `IllegalStateException` (TA-3 prüft nur der Service).
- **Kein Scheduler im Backend:** kein `@Scheduled`, kein `@EnableScheduling`, kein ShedLock, kein `TaskScheduler`
  (gesucht in `core-pos/`, Java, YAML, `pom.xml`). Es gibt kein Paket für einen Auslöser außer den Controllern
  (`domain/<aggregate>/web/`, `web/`); die ArchUnit-Regeln kennen nur Controller als Aufrufer von Use Cases
  (`architecture/DependencyArchitectureTest.controllersKnowOnlyUseCasesAndReadFacades`), `BeanArchitectureTest` prüft
  `@Service` und `@RestController`, `UseCaseArchitectureTest.useCasesHaveOnlyProcess` erlaubt in einem Use Case nur
  `process`. Skill `use-case` und `schaffbar-backend/CLAUDE.md` („Architecture“) kennen nur den Controller als
  Einstieg.
- **Zeit:** kein `Clock`-Bean; die Entities nehmen `Instant.now()` (`RfidTagAssignment.assignRfidTag`,
  `WorkshopUsage.of`, …), ein Wert „bis jetzt“ wird als `Instant` hineingereicht
  (`WorkshopUsageService.getBillingTotalUntil(…, @NotNull Instant now)`, `WorkshopSessionReadFacade`: `Instant now`
  einmal). `shared/time/WorkshopTime.ZONE` (`Europe/Berlin`) nur für Tag und Uhrzeit der Werkstatt;
  `architecture/TimeArchitectureTest` verbietet die Zone der JVM, nicht `Instant.now()`.
- **Konfiguration:** `src/main/resources/application.yaml` mit Umgebungsvariablen und Vorgabe
  (`${CORS_ALLOWED_ORIGINS:…}` unter `application.cors`), gelesen per `@Value` in `SecurityConfiguration`; keine
  `@ConfigurationProperties`. Keine Test-Konfiguration (`src/test/resources` gibt es nicht).
- **Betrieb:** ein Backend-Container (`infrastructure/docker-compose.yml`, `deployment.md`: `schaffbar-backend-1`).
- **Geräte:** `web/device/DeviceController.assignRfidTagOrShowOwner` (TA-12) – ohne wartende Anfrage antwortet die
  Theke „RFID nicht zugewiesen“ (`DeviceMessages`, `NO_RFID_TAG_ASSIGNMENT_WAITING`); jede andere `RuntimeException`
  „Unerwarteter Fehler“ (`DeviceMessages.UNEXPECTED`).
- **Tests:** `integration/RfidTagAssignmentAcceptanceTest` (`ta1_` … `ta10_`), `integration/fixture/SchaffbarFixture`
  (`endWaitingRfidTagAssignment()` – nur eine Anfrage darf warten, ein Test, der eine hinterlässt, räumt auf; Skill
  `backend-testing`, „Setup“). Alle Integrationstests teilen einen Spring-Kontext; `@IntegrationTest` ohne
  `@TestPropertySource` – „Something that would change the context is a reason to talk first“.

**Portal** (Pfade ab `schaffbar-portal/src/app/`) – was passiert, wenn die Anfrage im Backend verschwindet:

- Seite der Person `users/pages/user-detail/`: `user-detail.component.ts` ruft im Konstruktor
  `detailsStore.pollRfidTagAssignment(detailsStore.isWaitingForRfidTag)`; der Store
  (`user-detail.store.ts`, `pollRfidTagAssignment`) lädt die Zuweisung alle 3 s neu (`RFID_TAG_POLL_INTERVAL_MS`),
  **solange sie wartet – unabhängig davon, ob der Dialog offen ist**. `currentRfidTagAssignmentResource`
  (`shared/api/rfid-tag-assignments/rfid-tag-assignments.api-service.ts`) macht aus der leeren Liste `null`.
- Dialog „RFID-Tag zuweisen“ `users/components/assign-rfid-tag-dialog/`: `step` ist ein `computed` aus der Zuweisung
  (per `inputBinding` vom Store) – `null` ergibt „Art wählen“ (`choose`); der Kommentar dort beschreibt genau diesen
  Weg für den Abbruch („after a cancel the page reloads the assignment, it comes back `null` and the dialog is at the
  choice again“). Kein Fehler, kein hängender Zustand; das Abfragen endet von selbst (`isWaitingForRfidTag` wird
  `false`).
- Karte „RFID-Tag“ `users/components/user-rfid-tag-card/` und Badge im Kopf (`user-detail.component.html`): folgen
  derselben Zuweisung – danach „Kein RFID-Tag zugewiesen.“, das Badge verschwindet.
- „Zuweisung abbrechen“ in den ≤ 3 s, bevor die Seite es merkt: `409` `NO_RFID_TAG_ASSIGNMENT_WAITING`, Text
  `public/i18n/de.json` „Keine Anfrage wartet mehr auf einen Tag – vielleicht wurde der Tag gerade zugewiesen oder die
  Anfrage schon abgebrochen.“ – passt auch auf eine abgelaufene; `cancelRfidTagAssignment` lädt im `onError` neu.
- Seite RFID-Tags `rfid-tags/pages/rfid-tag-list/`: Banner „Wartet auf Tag“ ohne Abfragen – bleibt bis zum Neuladen
  stehen, wie heute nach einem Abbruch an anderer Stelle (in der Spec „Anfrage abbrechen“ unter „Nicht dabei“, Aufgabe
  „Seiten aktualisieren sich selbst“).
- Text im Schritt „Tag auflegen“ (`users.dialogs.assignRfidTag.waiting.message`): „… Der Dialog kann geschlossen
  werden – die Anfrage bleibt bestehen.“ Entscheidung „„RFID-Tag zuweisen“ wartet“ (09.11.2026): „geschlossen bleibt
  die Anfrage bestehen“.
- `RFID_TAG_ASSIGNMENT_ALREADY_WAITING` (de.json): „… zuerst deren Tag … halten oder ihre Anfrage abbrechen (Seite
  RFID-Tags zeigt, wer wartet).“

**Prototyp** (mit dem Werkzeug Artifact gelesen am 27.11.2026): `project/RfidAssignDialog.dc.html` (Schritt „Tag
auflegen“: „Du kannst den Dialog auch schließen – die Zuweisung bleibt aktiv.“), `project/RfidTags.dc.html` (Kasten
„Wartet auf Tag (1)“), `project/UserDetail.dc.html`, `Main.dc.html`, `Users.dc.html`: **keine Frist, kein „noch N
min“, kein Zustand „abgelaufen“** – die Anzeige steht nur in `docs/aufgaben.md`.

**Daten** (lesend `GET http://127.0.0.1:5000/api/v1/rfid-tag-assignments` am 27.11.2026, lokales Backend): zwei
Zuweisungen, beide `ASSIGNED`, **keine wartet**. Das Alter einer wartenden Anfrage liefert die API nicht. Nicht
geprüft: die Daten auf dem Server der Werkstatt.

### Vertrag

<!--
Die Entscheidungen, gegen die Backend und Portal bauen. Für eine Geschäftsregel die Tabelle aus dem Skill
business-rule („The contract“): Id und Regel, genaue Bedingung, wann geprüft wird, bestehende Daten, Ort der Regel,
Exception und Code, Fehlertext de/en, API-Änderung, Verhalten im Portal, Geräte. Für anderes: geänderte Endpunkte und
Felder, Fehlercodes, Verhalten im Portal, Geräte. Jede Zeile entschieden oder als offene Frage unten.
-->

| Entscheidung | Festgelegt |
| --- | --- |
| Id und Regel | **TA-13** (nächste freie Id, `domain/rfid_tag_assignment/README.md`), Zeile unter „Business Rules / Invariants“: "A waiting request (`WAITING_FOR_ASSIGNMENT`) that has waited longer than the timeout is cancelled by the backend – like TA-10, it is deleted without history". Eine Id, weil das README jedes Verhalten des Aggregats mit Id führt (TA-6, TA-12) und der Abnahmetest nach ihr heißt (Skill `backend-testing`, „one method per README rule with its number“). |
| Genaue Bedingung | Die eine wartende Anfrage (`WAITING_FOR_ASSIGNMENT`), deren `requestedAt` (Zeile „Zeitpunkt der Anfrage“) **vor** „jetzt − Frist“ liegt (Frist 10 min, Zeile „Konfiguration“); Leihtag und fester Tag gleich (TA-3 sperrt für beide). Eine zugewiesene Zuweisung (`ASSIGNED`) wird nie angefasst. Wartet nichts oder ist die Anfrage jünger: nichts geschieht, **keine Exception** – anders als `cancelRfidTagAssignment`, wo „nichts wartet“ eine Ablehnung ist; hier ist es der Normalfall. |
| Wann geprüft | Nur durch den Scheduler, **jede Minute** (Frage 1 (a), entschieden 28.11.2026) – so steht es in `docs/aufgaben.md` („ein Scheduler“). TA-3 beim Anfragen und TA-4 beim Auflegen bleiben unverändert: zwischen Ablauf der Frist und dem nächsten Lauf sperrt eine abgelaufene Anfrage noch und bekommt noch einen Tag – höchstens ein Intervall lang, hingenommen. Nach einem Neustart erledigt der erste Lauf, was während des Stillstands abgelaufen ist. |
| Zeitpunkt der Anfrage | Neues Feld **`requestedAt`** in `RfidTagAssignment` (`@NotNull Instant`, gesetzt in `of(…)` mit `Instant.now()`, Getter wie die anderen) und Migration **`V10__rfid_tag_assignment_requested_at.sql`**: Spalte `requested_at TIMESTAMP WITHOUT TIME ZONE` hinzufügen, alle bestehenden Zeilen mit `updated_at` füllen, dann `NOT NULL` (Frage 2 (a), entschieden 28.11.2026). Bei einer wartenden Zeile ist `updated_at` genau der Zeitpunkt der Anfrage (sie wird nie geändert), bei einer zugewiesenen der Zeitpunkt der Zuweisung – den echten Zeitpunkt der Anfrage gibt es nicht, niemand liest ihn für eine zugewiesene. Nicht in View, `ApiDto` oder Event-Payload (Zeile „API-Änderung“); die Historie (`RfidTagAssignmentHistory`) bekommt ihn nicht. |
| Zeit | Gespeichert und verglichen wird `Instant` (UTC); die Zone der Werkstatt (`WorkshopTime`) spielt keine Rolle – es geht um eine Dauer, nicht um einen Tag oder eine Uhrzeit. Kein `Clock`-Bean (gibt es nicht; die Entities nehmen `Instant.now()`). Der Auslöser rechnet den Stichtag **einmal** aus (`Instant.now()` minus Frist) und reicht ihn als `@NotNull Instant` an Use Case und Service weiter – wie `getBillingTotalUntil(…, Instant now)`; so prüfen die Tests mit einem festen Stichtag statt mit der Uhr. |
| Abbruch – derselbe Weg wie TA-10 | Der Befehl der Entity bleibt `RfidTagAssignment.cancel()` (mit seiner Absicherung), das Event bleibt **`RFID_TAG_ASSIGNMENT_CANCELLED`** mit derselben Payload (id, customerId), die Anfrage wird gelöscht, keine Historie. Kein neuer `EventType`, keine neue Payload. Grundlage: Vorgabe Piotr (derselbe Weg wie „Anfrage abbrechen“) und das Vorbild C-4 – `CustomerDelete` bricht mit demselben Event ab, der Auslöser steht nicht im Event. Unterscheidbar ist der Ablauf im Log: der Service schreibt `log.info` mit „expired“/Frist (Skill `aggregate`, „Service“). |
| Ort der Regel | Skill `aggregate`, „Where a rule lives“: „the aggregate found by that state“ → **der Service**. Neuer Service-Befehl in `RfidTagAssignmentService`, der die wartende Anfrage sucht (wie `assignRfidTag` über `findWaitingForAssignment()`), ihren Zeitpunkt mit dem Stichtag vergleicht und dann `cancel()`, `delete(assignment)`, Outbox, `log.info` – wie `cancelRfidTagAssignment`. Er braucht kein zweites Aggregat (die Person wird nicht geladen: eine Anfrage einer gelöschten Person gibt es nicht, C-4). Davor ein Use Case, der nur weiterleitet (`schaffbar-backend/CLAUDE.md`: „every change goes through a use case“). Aufbau nach Frage 3 (a), entschieden 28.11.2026: **Service-Befehl** `RfidTagAssignmentService.cancelExpiredRfidTagAssignment(@NotNull Instant requestedBefore)` (`@Command`, `void`); **Use Case** `use_case/RfidTagAssignmentCancelExpired.process(@NotNull Instant requestedBefore)` (`@Command`, leitet nur weiter); **Auslöser** im neuen Paket `job/`: `RfidTagAssignmentCancelExpiredJob` (`@Component`, Frist per `@Value` aus der Property, eine Methode mit `@Scheduled` jede Minute, rechnet `Instant.now()` minus Frist und ruft nur den Use Case – kennt wie ein Controller nur Use Cases); **`@EnableScheduling`** in einer neuen `SchedulingConfiguration` neben `SecurityConfiguration` (Wurzelpaket `de.schaffbar.core_pos`). Der Befehl der Entity bleibt `cancel()`. Wie ein Job im Einzelnen gebaut wird (Annotationen, Felder, Abschnitte), legen die ergänzten `CLAUDE.md` und Skill `use-case` fest (Umfang). |
| Exception und Code | Keine – niemand wird abgelehnt. Keine neue Exception, kein neuer Code, keine Übersetzung. |
| Fehlertexte | Unverändert. `NO_RFID_TAG_ASSIGNMENT_WAITING` („… oder die Anfrage schon abgebrochen“) passt auch auf eine abgelaufene Anfrage; `RFID_TAG_ASSIGNMENT_ALREADY_WAITING` nennt weiter Auflegen oder Abbrechen – mit der Frist stimmt er weiter. |
| API-Änderung | **Keine.** Kein neuer Endpunkt, `GET /rfid-tag-assignments` unverändert – **kein** Feld `requestedAt` oder Ablaufzeit im `RfidTagAssignmentApiDto`: ein geändertes `*ApiModel` verlangt im selben Schritt die API-Schicht des Portals (Skill `rest-api`, „The contract with the portal“), und das Portal braucht das Feld erst für „noch N min“ (nicht dabei). `RfidTagAssignmentView` bleibt ebenso – der Service arbeitet mit der Entity, nicht mit der View. Bruno: keine Änderung. |
| Konfiguration | Frage 1 (a), entschieden 28.11.2026: **Frist 10 min** als Property in `src/main/resources/application.yaml`, mit Umgebungsvariable und Vorgabe wie bei CORS: `application.rfid-tag-assignment.waiting-timeout: ${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:10m}`, gelesen als `Duration`. **Intervall jede Minute, fest im Code** (keine Property). Eine Anfrage endet also 10–11 min nach dem Anfragen. `application-dev.yaml` / `application-prod.yaml` bleiben ohne Eintrag (die Vorgabe gilt überall). |
| Gleichzeitig: Abbruch und Auflegen | Hält jemand im selben Augenblick einen Tag an die Theke, schützt `@Version` (`updatedAt`): wer zuerst schreibt, gewinnt. Gewinnt das Auflegen, scheitert der Lauf des Schedulers mit einer `OptimisticLock…`-Exception (Fehler im Log, die Zuweisung bleibt, der nächste Lauf findet nichts mehr); gewinnt der Abbruch, zeigt die Theke „Unerwarteter Fehler“ (`DeviceMessages.UNEXPECTED`). Hingenommen wie „Zwei gleichzeitige Anfragen“ (`docs/entscheidungen.md`, 22.11.2026: „sollte kaum vorkommen“) – kein eigener Code, kein Gerätetext. |
| Mehrere Instanzen | Keine Sperre (kein ShedLock): es läuft ein Backend-Container (`infrastructure/docker-compose.yml`, `deployment.md`). Liefen zwei, bräche einer ab und der andere fände nichts oder scheiterte wie oben. |
| Bestehende Daten | Lokal wartet keine Anfrage (geprüft 27.11.2026). Auf dem Server nicht geprüft: eine Anfrage, die beim Deploy schon länger als die Frist wartet, bricht der erste Lauf ab – gewollt. `V10` füllt `requested_at` aller bestehenden Zeilen aus `updated_at` (Zeile „Zeitpunkt der Anfrage“); eine Zeile ohne `updated_at` gibt es über die Anwendung nicht (`@Version` setzt es beim Anlegen) – fände die Migration doch eine, scheitert `NOT NULL` beim Start, und das ist zu melden, nicht zu raten. |
| Verhalten im Portal | **Keine Änderung.** Die Seite der Person fragt die wartende Zuweisung alle 3 s ab, auch bei geschlossenem Dialog (`users/pages/user-detail/user-detail.component.ts`, `user-detail.store.ts` `pollRfidTagAssignment`); verschwindet die Anfrage, wird sie `null`: der offene Dialog springt auf „Art wählen“ (`assign-rfid-tag-dialog.component.ts`, `step`), die Karte zeigt „Kein RFID-Tag zugewiesen.“ mit „RFID-Tag zuweisen …“, das Badge verschwindet, das Abfragen endet – derselbe Weg wie nach „Zuweisung abbrechen“ an anderer Stelle, ohne Fehlermeldung und ohne hängenden Zustand. Ein „Zuweisung abbrechen“ in den ≤ 3 s davor bekommt `409` mit einem Text, der passt, und lädt neu. Das Banner auf der Seite RFID-Tags bleibt bis zum Neuladen stehen, wie heute nach jedem Abbruch. Ein Hinweis „Anfrage abgelaufen“ ginge nur mit einer neuen Unterscheidung im Portal (abgelaufen vs. anderswo abgebrochen) und gehört zur Anzeige „noch N min“ (Umfang, „Nicht dabei“). |
| Geräte | Keine Änderung. Wird nach dem Ablauf ein Tag an die Theke gehalten, antwortet sie wie heute ohne wartende Anfrage „RFID nicht zugewiesen“ (TA-4, `DeviceMessages`) – kein neuer Eintrag in `DeviceMessages.BY_CODE`, kein Gerätetest. |
| Tests | Nach Skill `backend-testing`, „Which tests a change needs“ – Entity (Zeitpunkt der Anfrage, falls neues Feld; `cancel()` hat seine Tests), Service (der neue Befehl: bricht die abgelaufene Anfrage ab und speichert `RFID_TAG_ASSIGNMENT_CANCELLED`; eine jüngere bleibt; ohne wartende Anfrage nichts, keine Outbox; eine zugewiesene wird nicht angefasst), der Use Case leitet nur weiter (kein eigener Test), Abnahmetest `ta13_…` in `RfidTagAssignmentAcceptanceTest` (die Prüfung liest die Datenbank). Nach Frage 3 (a): der Abnahmetest ruft den Use Case über eine neue Methode der `SchaffbarFixture` mit einem Stichtag in der Zukunft auf und prüft über die API – die Anfrage ist weg, keine Historie, eine andere Person kann anfragen (TA-3 frei); eine Anfrage, die jünger als der Stichtag ist, bleibt (dann mit `// cleanup` und `endWaitingRfidTagAssignment()`). Der Job bekommt einen Unit-Test (Mockito für den Use Case): er ruft den Use Case mit „jetzt − Frist“ auf. Beides schreibt die Rolle Backend erst in den Skill `backend-testing` und folgt dann ihm. Der Scheduler läuft im gemeinsamen Kontext der Integrationstests mit der echten Frist mit; kein Test hält eine Anfrage so lange – keine Test-Konfiguration, keine Änderung an `@IntegrationTest`. |

### Umfang

<!-- Was Backend, Portal und Doku ändern (Klassen, Seiten, README, entscheidungen.md, aufgaben.md) – und was
ausdrücklich nicht dazugehört. -->

**Backend** (Code ab `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`, Tests ab
`…/src/test/java/de/schaffbar/core_pos/`, Ressourcen und Doku ab `schaffbar-backend/core-pos/`):

- **Regeln für den neuen Baustein zuerst** (Frage 3 (a); sie gelten, bevor der Job geschrieben wird – „A changed
  structure rule changes its ArchUnit rule and the skill that describes it in the same step“):
  - `schaffbar-backend/CLAUDE.md`, „Architecture“: Zeile `job/` im Baum (ein Auslöser per Zeitplan, ruft nur Use
    Cases) und die Regel „a job knows only use cases“ neben „A controller knows only use cases and read facades“;
  - Skill `schaffbar-backend/.claude/skills/use-case/SKILL.md`: der Job als zweiter Aufrufer eines Use Case neben dem
    Controller (Diagramm, „Shape“), wie ein Job gebaut ist (Paket `job/`, `@Component`, Property per `@Value`, eine
    `@Scheduled`-Methode, die den Use Case mit dem ausgerechneten Wert aufruft), Name eines Use Case, dessen Befehl
    der Entity schon einen Use Case hat (`RfidTagAssignmentCancelExpired` neben `RfidTagAssignmentCancel`), Tabelle
    „Tests that enforce it“ um die neue Regel;
  - Skill `schaffbar-backend/.claude/skills/backend-testing/SKILL.md`: „Which tests a change needs“ / „Where a test
    lives“ um den Job (Unit-Test mit Mockito: ruft den Use Case mit „jetzt − Frist“), „Acceptance test“ um eine
    Regel, die ein Job auslöst (Trigger über eine Methode der `SchaffbarFixture`, die den Use Case aufruft, statt
    `api()`; `then()` liest weiter über die API), „The fixture“ um diese Methode;
  - ArchUnit `src/test/java/…/architecture/DependencyArchitectureTest`: neue Regel `jobsKnowOnlyUseCases` wie
    `controllersKnowOnlyUseCasesAndReadFacades` (Klassen in `..job..` hängen von keinem Bean außer Use Cases ab),
    die Paketkonstante in `ArchitectureSupport`; einmal gegen einen absichtlichen Verstoß geprüft, streng (kein
    Freeze);
- `domain/rfid_tag_assignment/RfidTagAssignment`: Feld `requestedAt` (Zeile „Zeitpunkt der Anfrage“);
  `src/main/resources/db/migration/V10__rfid_tag_assignment_requested_at.sql` (hinzufügen, aus `updated_at` füllen,
  `NOT NULL`);
- `domain/rfid_tag_assignment/RfidTagAssignmentService`: `cancelExpiredRfidTagAssignment(Instant requestedBefore)`
  (Zeile „Ort der Regel“), falls nötig eine Abfrage im `RfidTagAssignmentRepository` nach Skill `aggregate`,
  „Repository“; `cancel()`, `RfidTagAssignmentEventFactory`, Payload und `EventType` bleiben;
- neu `use_case/RfidTagAssignmentCancelExpired`;
- neu `job/RfidTagAssignmentCancelExpiredJob` und `SchedulingConfiguration` (`@Configuration`, `@EnableScheduling`)
  im Wurzelpaket neben `SecurityConfiguration`;
- `src/main/resources/application.yaml`: `application.rfid-tag-assignment.waiting-timeout:
  ${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:10m}`;
- Tests nach Skill `backend-testing` (Zeile „Tests“): Entity (`of` setzt `requestedAt`), Service (der neue Befehl),
  Job (Unit-Test), `integration/RfidTagAssignmentAcceptanceTest.ta13_…` mit der neuen Methode in
  `integration/fixture/SchaffbarFixture`, die neue ArchUnit-Regel; `mvn -q test`;
- `domain/rfid_tag_assignment/README.md`: TA-13 unter „Business Rules / Invariants“ – „Enforced in“
  `RfidTagAssignmentService.cancelExpiredRfidTagAssignment()`, used by `RfidTagAssignmentCancelExpired`, triggered
  every minute by `RfidTagAssignmentCancelExpiredJob` (timeout `application.rfid-tag-assignment.waiting-timeout`,
  default 10 minutes); Attribut `requestedAt` (`Instant`, `@NotNull`, set on request); Lifecycle um
  „`WAITING_FOR_ASSIGNMENT` → _(deleted after the timeout, no history)_“; Tabelle „Commands“ um „Cancel expired
  request | `cancelExpiredRfidTagAssignment` | requestedBefore | `RfidTagAssignmentCancelExpired`“; „Domain Events“
  unverändert, bei `RFID_TAG_ASSIGNMENT_CANCELLED` darf stehen, dass TA-10, C-4 und TA-13 es auslösen;
- `docs/ddd-overview.md` und `docs/ddd-uebersicht.md`: `RfidTagAssignmentCancelExpired` in „4. Use Cases“ (Liste
  „Only their own aggregate“), der Job als Einstieg neben den Controllern („Bounded Context“, Struktur);
- keine Exception, kein Code, kein Endpunkt, keine Bruno-Änderung, keine `DeviceMessages`.
- Für den Deploy: Neustart des Backends; Flyway `V10` läuft beim Start. Das Portal muss nicht neu deployt werden.

**Portal: keine Änderung.** Begründung in der Zeile „Verhalten im Portal“: die Seite der Person fragt die wartende
Zuweisung ohnehin alle 3 s ab (`schaffbar-portal/src/app/users/pages/user-detail/user-detail.store.ts`,
`pollRfidTagAssignment`; `user-detail.component.ts`), Dialog
(`users/components/assign-rfid-tag-dialog/assign-rfid-tag-dialog.component.ts`, `step`) und Karte
(`users/components/user-rfid-tag-card/`) folgen der neu geladenen Zuweisung, der Fehlerfall `409` hat einen
passenden Text (`public/i18n/de.json`, `shared.errors.NO_RFID_TAG_ASSIGNMENT_WAITING`) und lädt neu
(`cancelRfidTagAssignment`, `onError`); die API ändert sich nicht. Damit entfallen `implement-portal` und `verify`.

**Doku** (nach den Rollen – ohne Portal-Teil macht das die Rolle Backend, `.claude/agents/implement-backend.md`):

- `docs/aufgaben.md`: die Zeile „Wartende Anfragen aufräumen“ unter „RFID-Tag-Zuweisung“ ist nur zum Teil erledigt –
  sie wird nicht gelöscht, sondern auf den Rest gekürzt: Funktion „Restzeit einer Anfrage“, Beschreibung „Anzeige
  „noch N min“ im Dialog „RFID-Tag zuweisen“, auf der Karte und im Banner“, Backend „Zeitpunkt der Anfrage oder
  Ablaufzeit in `GET /rfid-tag-assignments` – die Frist kennt nur das Backend (TA-13)“. Punkt 2 der Reihenfolge in
  „Backend-Funktionen für das Portal“ („Wartende Anfragen aufräumen …“) fällt weg. Stufe 1 der „Agenten-Pipeline“
  bleibt, bis Piotr den Pilot auswertet.
- `docs/entscheidungen.md` mit dem Datum der Freigabe: unter „Backend: Fehler und Regeln“ (oder einem passenden
  Abschnitt) „Wartende Tag-Anfrage läuft ab (TA-13)“ – Frist 10 min als Property mit Umgebungsvariable, Lauf jede
  Minute fest im Code (Frage 1 (a)), derselbe Weg und dasselbe Event wie TA-10 (Vorbild C-4), kein ShedLock (ein
  Container), der gleichzeitige Abbruch beim Auflegen hingenommen; `requestedAt` als eigenes Feld, alte Zeilen aus
  `updated_at` gefüllt (Frage 2 (a)); unter „Backend: Aufbau“ „Jobs“: Paket `job/`, ein Job ruft nur Use Cases,
  ArchUnit `jobsKnowOnlyUseCases` (Frage 3 (a)) – alle mit dem 28.11.2026. Die
  Entscheidung „„RFID-Tag zuweisen“ wartet“ (09.11.2026) bleibt – „Schließen“ bricht nicht ab; ab jetzt bricht das
  Backend nach der Frist ab.

**Nicht dabei:**

- die Anzeige „noch N min“ (Vorgabe Piotr) – mit ihr kommt das Feld in `GET /rfid-tag-assignments` und die API-Schicht
  des Portals; dann auch ein Hinweis „Anfrage abgelaufen“ im Dialog, falls gewünscht;
- der Text im Schritt „Tag auflegen“ („… die Anfrage bleibt bestehen.“) nennt die Frist nicht – stimmt weiter für das
  Schließen; ändern zusammen mit „noch N min“;
- eine Frist auch in TA-3 / TA-4 (eine abgelaufene, noch nicht abgebrochene Anfrage beim Anfragen übergehen) – nicht
  verlangt, höchstens ein Intervall Unterschied;
- die Seite RFID-Tags lädt sich nicht von selbst neu – Aufgabe „Seiten aktualisieren sich selbst“;
- ein `Clock`-Bean für das ganze Backend (alle Entities nehmen `Instant.now()`) – nicht nötig, der Stichtag wird
  hineingereicht.

### Offene Fragen

<!-- Jede Frage mit den Möglichkeiten und einer Empfehlung; Piotr antwortet darunter. Ohne beantwortete Fragen keine
Freigabe. -->

- [x] **1. Frist, Intervall und Konfiguration:** Wie lange darf eine Anfrage warten, wie oft schaut der Scheduler,
      und ist das einstellbar? Der Prototyp nennt keine Frist. An der Theke dauert Anfragen und Auflegen Sekunden bis
      wenige Minuten; seit TA-10 lässt sich eine Anfrage, die sperrt, auch von Hand abbrechen (der Fehlertext von TA-3
      sagt es) – der Scheduler ist das Sicherheitsnetz. – Möglichkeiten:
      (a) Frist **10 min**, Lauf **jede Minute** (eine Anfrage endet also 10–11 min nach dem Anfragen); die Frist als
      Property mit Vorgabe in `application.yaml` und Umgebungsvariable wie bei CORS
      (`application.rfid-tag-assignment.waiting-timeout: ${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:10m}`, gelesen als
      `Duration`), das Intervall fest im Code;
      (b) wie (a), auch das Intervall als Property;
      (c) beides fest im Code, ohne Property;
      (d) eine andere Frist (5 min: weniger Wartezeit für die nächste Person, aber knapp, wenn an der Theke zwischen
      Anfragen und Auflegen noch etwas anderes passiert; 15–30 min: großzügiger, sperrt länger).
      – Empfehlung: (a) – 10 min reichen für die Theke mit Unterbrechung und lassen eine vergessene Anfrage nicht lange
      sperren; die Frist ist der Wert, den die Werkstatt nach den ersten Wochen vielleicht anpasst, ohne neuen Build;
      ein einstellbares Intervall braucht niemand.
      Antwort: (a) – Frist 10 min als Property `application.rfid-tag-assignment.waiting-timeout` mit
      `${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:10m}`, Lauf jede Minute fest im Code (Piotr über die Hauptsitzung,
      28.11.2026).

- [x] **2. Woher der Zeitpunkt der Anfrage kommt:** `RfidTagAssignment` speichert ihn nicht. – Möglichkeiten:
      (a) neues Feld `requestedAt` (`@NotNull Instant`, gesetzt in `of(…)`), Migration `V10` mit Spalte
      `requested_at TIMESTAMP WITHOUT TIME ZONE NOT NULL`, bestehende Zeilen aus `updated_at` gefüllt – bei einer
      wartenden ist das genau der Zeitpunkt der Anfrage (sie wird nie geändert), bei einer zugewiesenen der Zeitpunkt
      der Zuweisung (der echte Zeitpunkt der Anfrage ist nirgends gespeichert; niemand liest ihn für eine zugewiesene);
      (b) wie (a), aber die Spalte darf `NULL` sein und nur wartende Zeilen werden gefüllt – ehrlicher bei alten
      zugewiesenen, dafür ein nullbares Feld mit Kommentar („null for assignments requested before V10“);
      (c) kein neues Feld: `updatedAt` (`@Version`) als Zeitpunkt der Anfrage – keine Migration, aber die Version für
      optimistisches Sperren trägt dann eine fachliche Bedeutung und stimmt nur, solange eine wartende Anfrage nie
      geändert wird (z. B. nicht mehr bei einem späteren „Art ändern“).
      – Empfehlung: (a) – der Zeitpunkt ist fachlich (die Frist, später „noch N min“) und gehört in ein eigenes Feld wie
      `createdAt` bei den Lesegeräten; `NOT NULL` hält die Entity einfach, und der aufgefüllte Wert alter zugewiesener
      Zeilen wird nirgends gezeigt.
      Antwort: (a) – neues Feld `requestedAt`, Migration `V10` mit `requested_at NOT NULL`, bestehende Zeilen aus
      `updated_at` gefüllt (Piotr über die Hauptsitzung, 28.11.2026).

- [x] **3. Wo der Scheduler liegt und wie er den Abbruch auslöst:** Das Backend hat keinen Scheduler und keinen Ort
      für einen Auslöser außer den Controllern; ArchUnit und Skills kennen nur Controller als Aufrufer von Use Cases,
      ein Use Case hat nur `process` (`UseCaseArchitectureTest`), und `RfidTagAssignmentCancel` ist als Name vergeben.
      – Möglichkeiten:
      (a) neues Paket `job/` (neben `use_case/`, `read_facade/`, `web/`) mit `RfidTagAssignmentCancelExpiredJob`
      (`@Component`, die Property per `@Value`, eine Methode mit `@Scheduled`, rechnet den Stichtag und ruft nur einen
      Use Case – wie ein Controller); Use Case `RfidTagAssignmentCancelExpired.process(@NotNull Instant
      requestedBefore)`, Service-Befehl `cancelExpiredRfidTagAssignment(@NotNull Instant requestedBefore)`, Befehl der
      Entity bleibt `cancel()`; `@EnableScheduling` in einer `SchedulingConfiguration` neben
      `SecurityConfiguration`. Dazu in derselben Änderung: `schaffbar-backend/CLAUDE.md` („Architecture“, Regel „a job
      knows only use cases“), Skill `use-case` (ein Job ist ein zweiter Aufrufer neben dem Controller; Name eines Use
      Case, dessen Befehl schon einen hat), Skill `backend-testing` (wie ein Job getestet wird: ein Unit-Test, dass
      er den Use Case mit „jetzt − Frist“ aufruft; der Abnahmetest `ta13_…` ruft den Use Case über eine Methode der
      `SchaffbarFixture` mit einem Stichtag in der Zukunft auf und prüft über die API: Anfrage weg, keine Historie,
      eine andere Person kann anfragen; eine jüngere Anfrage bleibt), eine ArchUnit-Regel `jobsKnowOnlyUseCases` wie
      `controllersKnowOnlyUseCasesAndReadFacades`;
      (b) wie (a), aber ohne neue ArchUnit-Regel – nur `CLAUDE.md` und Skills;
      (c) der Auslöser als `@Scheduled`-Methode im Use Case selbst – verstößt gegen `useCasesHaveOnlyProcess`, bräuchte
      eine Ausnahme (ArchUnit ist streng, 22.11.2026) – nicht empfohlen.
      – Empfehlung: (a) – ein Job ist ein Einstieg wie ein Controller und bekommt dieselbe Regel; ohne Ort in
      `CLAUDE.md` und Skills kopiert der nächste Agent, was er findet, und die Regel kostet eine Zeile wie die der
      Controller. Die Namen folgen dem Muster `<Aggregat><Befehl>` mit einem Zusatz, weil `RfidTagAssignmentCancel`
      schon der Abbruch einer bestimmten Person ist.
      Antwort: (a) – Paket `job/` mit `RfidTagAssignmentCancelExpiredJob`, Use Case `RfidTagAssignmentCancelExpired`,
      Service-Befehl `cancelExpiredRfidTagAssignment`, `SchedulingConfiguration`; die Änderungen an
      `schaffbar-backend/CLAUDE.md`, an den Skills `use-case` und `backend-testing` und die ArchUnit-Regel
      `jobsKnowOnlyUseCases` gehören ausdrücklich in den Umfang Backend (Piotr über die Hauptsitzung, 28.11.2026).

### Freigabe

<!-- Nur Piotr: „Freigegeben am <Datum>“. Erst danach beginnt das Backend. -->

Freigegeben am 28.11.2026 (Piotr im Chat, eingetragen von der Hauptsitzung)

## 2. Bericht Backend

<!--
- Geändert: Regeln (README-Zeilen), Exceptions und Codes, Klassen.
- Vertrag: wie in der Spec – oder jede Abweichung mit Grund (das Portal baut auf diesem Abschnitt).
- Tests: welche, Ergebnis von `mvn -q test` (Anzahl).
- Für den Deploy: Neustart, Migration.
- Nicht gemacht, nicht geprüft, offene Fragen.
-->

**Geändert** (Code ab `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`, Tests ab
`…/src/test/java/de/schaffbar/core_pos/`):

- Vorgezogener Block (vor dem Job): `schaffbar-backend/CLAUDE.md` – Zeile `job/` im Baum, Regel „A job knows only use
  cases“ neben der Controller-Regel, unter „Use cases and read facades“ der Job als zweiter Aufrufer, unter „Code“ die
  Form eines Jobs (`@Component` + `@RequiredArgsConstructor`, `private final`-Felder, Property mit `@Value`); Skill
  `use-case` – Diagramm, „Shape“ (Aufrufer Controller oder Job), Name eines zweiten Use Case zum selben
  Entity-Befehl (`RfidTagAssignmentCancelExpired` neben `RfidTagAssignmentCancel`), ein Wert „bis jetzt“ als
  `@NotNull Instant`-Parameter, neuer Abschnitt „Job“, Tests, Tabelle „Tests that enforce it“, Checkliste; Skill
  `backend-testing` – Ebene „Job“ in der Tabelle, „Which tests a change needs“, „Where a test lives“, neuer Abschnitt
  „Job“, `SchaffbarFixture`-Zeile, „A rule a job triggers“ unter „The fixture“ und „Acceptance test“, Checkliste;
  ArchUnit `architecture/DependencyArchitectureTest.jobsKnowOnlyUseCases` (+ `ArchitectureSupport.JOB`), streng –
  einmal gegen einen absichtlichen Verstoß geprüft (eine Klasse in `job/` mit `RfidTagAssignmentService` als Feld:
  2 Verstöße gemeldet, Feld und Konstruktor), der Verstoß wieder gelöscht.
- Regel **TA-13** in `domain/rfid_tag_assignment/README.md` unter „Business Rules / Invariants“ (Text wie im Vertrag,
  „Enforced in“ `RfidTagAssignmentService.cancelExpiredRfidTagAssignment()`, used by `RfidTagAssignmentCancelExpired`,
  triggered every minute by `RfidTagAssignmentCancelExpiredJob`, Property, Umgebungsvariable, Vorgabe 10 min);
  Attribut `requestedAt` mit Satz zu den alten Zeilen; Lifecycle; Zeile „Cancel expired request“ in „Commands“;
  bei `RFID_TAG_ASSIGNMENT_CANCELLED` „raised by TA-10, C-4 and TA-13 alike“. TA-13 war nicht in „Open Rules“.
- Keine Exception, kein Code, kein Endpunkt, keine `DeviceMessages`, kein Bruno-Request.
- `domain/rfid_tag_assignment/RfidTagAssignment`: Feld `@NotNull Instant requestedAt`, in `of(…)` mit `Instant.now()`
  gesetzt, Getter per Lombok.
- `src/main/resources/db/migration/V10__rfid_tag_assignment_requested_at.sql`: Spalte `requested_at TIMESTAMP WITHOUT
  TIME ZONE` hinzufügen, aus `updated_at` füllen, dann `NOT NULL`.
- `domain/rfid_tag_assignment/RfidTagAssignmentService.cancelExpiredRfidTagAssignment(@NotNull Instant
  requestedBefore)` (`@Command`, `void`): `findWaitingForAssignment()` (bestehend, keine neue Repository-Abfrage),
  gefiltert auf `requestedAt.isBefore(requestedBefore)`; nichts → `return` ohne Exception; sonst `cancel()`,
  `delete(assignment)`, Outbox, `log.info("Cancelled RFID tag assignment request of customer … after the waiting
  timeout (requested at …, before …) …")`. Der Abbruch steht im öffentlichen Befehl selbst, nicht in einem Helper –
  ArchUnit `serviceCommandsSaveTheirEvents` verlangt den Outbox-Aufruf dort.
- neu `use_case/RfidTagAssignmentCancelExpired.process(@NotNull Instant requestedBefore)` – leitet nur weiter.
- neu `job/RfidTagAssignmentCancelExpiredJob` (`@Component`, `@RequiredArgsConstructor`; Felder: der Use Case und
  `@Value("${application.rfid-tag-assignment.waiting-timeout}") private final @NonNull Duration waitingTimeout`;
  `@Scheduled(fixedRate = 1, timeUnit = MINUTES) cancelExpiredRfidTagAssignment()` rechnet `Instant.now().minus(
  waitingTimeout)` einmal und ruft nur den Use Case). Erster Lauf direkt beim Start.
- neu `SchedulingConfiguration` (`@Configuration`, `@EnableScheduling`) neben `SecurityConfiguration`.
- `src/main/resources/application.yaml`: `application.rfid-tag-assignment.waiting-timeout:
  ${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:10m}`; `application-dev.yaml` / `-prod.yaml` unverändert.
- `core-pos/lombok.config`: `lombok.copyableAnnotations += org.springframework.beans.factory.annotation.Value` – damit
  `@Value` auf dem `final`-Feld am Lombok-Konstruktor landet (mit `javap` geprüft) und der Job wie jede Bean nur
  `private final`-Felder hat. Der Auftrag nannte dazu einen „Hinweis in der Spec“ – in der Spec steht keiner; so
  entschieden und im Skill `use-case` („Job“), in `CLAUDE.md` („Code“) und `entscheidungen.md` („Jobs“) festgehalten.
- Doku: `core-pos/docs/ddd-overview.md` und `ddd-uebersicht.md` („Bounded Context“: der Job als Einstieg neben den
  Controllern; „4. Use Cases“, Liste „Only their own aggregate“: `RfidTagAssignmentCancelExpired`);
  `docs/entscheidungen.md` – „Jobs“ unter „Backend: Aufbau“, „Wartende Tag-Anfrage läuft ab“ unter „Backend: Fehler
  und Regeln“ (beide 28.11.2026), Nachsatz an „„RFID-Tag zuweisen“ wartet“ (09.11.2026);
  `docs/aufgaben.md` – Zeile gekürzt auf „Restzeit einer Anfrage“ (Text aus dem Umfang), Punkt 2 der Reihenfolge in
  „Backend-Funktionen für das Portal“ gestrichen, „Agenten-Pipeline“ unverändert.

**Vertrag:** wie in der Spec. Für das Portal ändert sich nichts: kein Pfad, kein Feld, kein Code, kein Text –
`GET /rfid-tag-assignments` liefert `requestedAt` **nicht** (weder `RfidTagAssignmentView` noch `…ApiDto` noch
Payload geändert). Eine abgelaufene Anfrage verschwindet wie nach „Zuweisung abbrechen“; das Event ist
`RFID_TAG_ASSIGNMENT_CANCELLED` (id, customerId). Grenze: eine Anfrage mit `requestedAt` genau gleich dem Stichtag
bleibt („vor“ = strikt).

**Tests** – `mvn -q test` (mit Docker, Testcontainers): **696 Tests in 88 Klassen, 0 Fehler, 0 übersprungen**
(gezählt aus `target/surefire-reports/`, vorher gelöscht). Ein erster Lauf scheiterte an
`DomainArchitectureTest.serviceCommandsSaveTheirEvents` (Outbox-Aufruf im Helper), behoben, siehe oben. Kein Uhrsprung
beobachtet. Flyway hat `V10` im Container angewendet (Log „Migrating schema "schaffbar" to version "10 - rfid tag
assignment requested at"“), der Kontext startet mit Job und Property (`10m` → `Duration`).

- Entity `RfidTagAssignmentTest.of_createsAWaitingRequestWithoutTagAndTheTimeOfTheRequest` (bisher
  `of_createsAWaitingRequestWithoutTag`, um `requestedAt` zwischen vorher/nachher erweitert).
- Service `RfidTagAssignmentServiceTest`, Abschnitt `cancelExpiredRfidTagAssignment`:
  `…_deletesARequestMadeBeforeTheCutoffWithoutHistory` (gelöscht, keine Historie, `RFID_TAG_ASSIGNMENT_CANCELLED` in
  der Outbox), `…_keepsARequestMadeAtTheCutoff` (Grenze, nichts gelöscht, keine Outbox),
  `…_withoutWaitingRequest_doesNothing` (keine Exception, nichts gelöscht, keine Outbox).
- Job `job/RfidTagAssignmentCancelExpiredJobTest.cancelExpiredRfidTagAssignment_cancelsWhatWasRequestedBeforeNowMinusTheTimeout`
  (Mockito, Stichtag zwischen vorher/nachher minus Frist).
- Abnahme `RfidTagAssignmentAcceptanceTest.ta13_aRequestWaitingLongerThanTheTimeoutIsCancelledWithoutHistory` über
  die neue `SchaffbarFixture.cancelExpiredRfidTagAssignment(Instant)` (Abschnitt `// jobs`, ruft den Use Case):
  Stichtag vor der Anfrage → sie wartet weiter; Stichtag eine Minute in der Zukunft → weg, keine Historie, der
  **zugewiesene Tag einer anderen Person bleibt** (prüft die Statusabfrage, die der Mock im Service-Test nicht sieht);
  danach kann eine andere Person anfragen (TA-3 frei), `// cleanup`.
- ArchUnit `jobsKnowOnlyUseCases` (läuft grün, einmal rot gegen den absichtlichen Verstoß).

**Für den Deploy:** Neustart des Backends; Flyway `V10` läuft beim Start (Spalte hinzufügen, aus `updated_at`
füllen, `NOT NULL`). Das Portal muss nicht neu deployt werden. Optional die Umgebungsvariable
`RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT` (Vorgabe `10m`). Eine Anfrage, die beim Start schon länger als 10 min wartet,
bricht der erste Lauf direkt nach dem Start ab – gewollt.

**Nicht gemacht, nicht geprüft, offene Fragen:**

- Nicht geprüft: die Daten auf dem Server (eine Zeile mit `updated_at IS NULL` ließe `V10` beim Start scheitern –
  über die Anwendung nicht möglich, laut Vertrag zu melden statt zu raten); die Konkurrenz Abbruch ↔ Auflegen
  (`@Version`) ist nicht getestet – hingenommen laut Vertrag, kein eigener Code.
- Nicht in einem Test gesehen: dass Spring den Job wirklich jede Minute auslöst (der Kontext startet mit ihm, ein
  Lauf mit der echten Frist ändert in den Tests nichts und schreibt nichts ins Log).
- Kein Use-Case-Test für `RfidTagAssignmentCancelExpired` (leitet nur weiter, Skill `backend-testing`).
- Offene Fragen: keine.

### Nachbesserung nach dem Review

Zu den Befunden 1–4 aus Abschnitt 5 (Code ab `schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/`, Tests
ab `…/src/test/java/de/schaffbar/core_pos/`):

- **Befund 1** (Entscheidung Piotr, 28.11.2026) – `core-pos/lombok.config` steht wieder auf dem Stand von `HEAD`
  (`git checkout`, kein `copyableAnnotations`). Neu `job/RfidTagAssignmentProperties`: `@Validated
  @ConfigurationProperties("application.rfid-tag-assignment") public record RfidTagAssignmentProperties(@NotNull
  Duration waitingTimeout)`. `RfidTagAssignmentCancelExpiredJob` bekommt ihn als `private final @NonNull`-Feld über
  `@RequiredArgsConstructor` (kein `@Value`, kein eigener Konstruktor) und rechnet `Instant.now().minus(
  this.rfidTagAssignmentProperties.waitingTimeout())`. Property und Umgebungsvariable unverändert
  (`${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:10m}`). Festgelegt nach den Skills und dort beschrieben:
  - **Aktiviert** mit `@ConfigurationPropertiesScan` an `CorePosApplication` – wie der Komponenten-Scan: ein neuer
    Record wird nirgends eingetragen; `@EnableConfigurationProperties(…)` an `SchedulingConfiguration` hätte eine Liste
    verlangt und die Properties an das Scheduling gebunden.
  - **Name und Ort:** ein Record pro Präfix `application.<thema>`, `<Thema>Properties`
    (`application.rfid-tag-assignment` → `RfidTagAssignmentProperties`), in `job/` neben dem Job, der ihn liest – nicht
    in `shared/` (kennt kein Feature) und nicht im Aggregat (der Service bekommt den Stichtag, nicht die Frist).
  - **`@Validated` mit `@NotNull`:** fehlt der Wert, startet das Backend nicht, statt dass jeder Lauf scheitert.
  - **ArchUnit:** `DependencyArchitectureTest.jobsKnowOnlyUseCases` lässt den Record durch, weil
    `@ConfigurationProperties` nicht mit `@Component` meta-annotiert ist – an der Regel nur ein Kommentar dazu, keine
    Änderung (deshalb kein neuer Versuch gegen einen Verstoß). `BeanArchitectureTest` ist nicht berührt: er prüft nur
    `@Service` und `@RestController`; Job und Record fallen nicht darunter (wie vorher – im Skill `use-case` unter „Not
    checked by ArchUnit“ jetzt ausdrücklich genannt).
  - **Texte:** `schaffbar-backend/CLAUDE.md` (Baum `job/`, „Use cases and read facades“, „Code“ – Spring beans);
    Skill `use-case` (Referenztabelle, Abschnitt „Job“ mit Beispiel von Job und Record und den Regeln für den Record,
    „Not checked by ArchUnit“, Checkliste); Skill `backend-testing`, „Job“ (der Record ist Testdaten mit `new`, kein
    Feld, kein Mock; Bindung und `@Validated` sieht der Kontext der Integrationstests); `docs/entscheidungen.md` – der
    Satz zu `@Value`/`lombok.config` unter „Jobs“ ist gestrichen, neu „Property eines Jobs“ (28.11.2026, Piotr nach dem
    Review von TA-13).
  - Test: `job/RfidTagAssignmentCancelExpiredJobTest` baut den Job mit `new RfidTagAssignmentProperties(waitingTimeout)`.
- **Befund 2** – `domain/rfid_tag_assignment/RfidTagAssignment.cancel()`: Kommentar der Absicherung „the service finds
  only a waiting request (TA-10, TA-13)“.
- **Befund 3** – `integration/RfidTagAssignmentAcceptanceTest.ta13_…`: über den drei Erwartungen nach dem Abbruch nur
  noch `// then`; der Kommentar `// an assigned tag is not touched` steht direkt über
  `expectRfidTagAssigned(customerWithTag, rfidTagId)`.
- **Befund 4** – Abweichung vom Vertrag, Zeile „Tests“: „eine zugewiesene wird nicht angefasst“ ist **nicht** im
  Service-Test `RfidTagAssignmentServiceTest`, sondern nur im Abnahmetest `ta13_…` (`expectRfidTagAssigned` der
  anderen Person) geprüft. Grund: der Service findet die Anfrage über `findWaitingForAssignment()`, also über den
  Status in der Datenbankabfrage; mit dem Mock des Repositorys gäbe ein solcher Test nur zurück, was der Test selbst
  stubbt, und bewiese nichts (Skill `backend-testing`: eine Regel, deren Prüfung die Datenbank liest, beweist der
  Abnahmetest). Die Aussage „Vertrag: wie in der Spec“ oben gilt für alles, was das Portal sieht; für die Tests gilt
  diese Abweichung.

Für das Portal ändert sich nichts (kein Pfad, kein Feld, kein Code). Für den Deploy wie oben – Neustart, Flyway `V10`;
die Property heißt und lautet wie bisher.

**Tests** – `mvn -q spotless:apply`, dann `mvn -q test` (mit Docker, `target/surefire-reports/` vorher gelöscht,
28.11.2026): **696 Tests in 88 Klassen, 0 Fehler, 0 übersprungen**. Der Kontext der Integrationstests startet mit dem
Record (ohne Bindung gäbe es keine Bean für den Job, ohne Wert scheiterte `@Validated`). Kein Uhrsprung
(„Billable duration must not be negative“ nicht im Log).

**Offene Fragen:** keine.

## 3. Bericht Portal

<!--
- Geändert: API-Schicht, Feature, Seiten und Dialoge, Übersetzungen de/en.
- Entscheidungen, die in docs/entscheidungen.md eingetragen wurden.
- Specs, Ergebnis von `npm run check`.
- Für die Abnahme: welche Seiten, Zustände und Dialoge im Browser anzusehen sind und wie jeder Zustand entsteht
  (welche Anfrage mit welcher Antwort simuliert wird).
- Abweichungen vom Vertrag, nicht gemacht, offene Fragen.
-->

Entfällt – die Aufgabe hat keinen Portal-Teil (Abschnitt 1, Umfang: „Portal: keine Änderung“); die Rolle Portal lief
nicht (Hauptsitzung, 28.11.2026).

## 4. Abnahme im Browser

<!-- Seiten, Zustände (auch simulierte Antworten), Desktop und Handy; was gefunden wurde. Nichts in die Datenbank
geschrieben (Skill verify-ui); Screenshots liegen nicht im Repo. -->

Entfällt – ohne Portal-Teil gibt es im Browser nichts Neues abzunehmen; die Rolle Verify lief nicht (Hauptsitzung,
28.11.2026).

## 5. Review

<!-- Befunde gegen CLAUDE.md und die Skills: Datei und Zeile, verletzte Regel, muss / sollte, Stand (offen, behoben).
Ohne die Begründung des Autors gelesen. -->

Gelesen in dieser Reihenfolge: Abschnitt 1 (bis Zeile 315); `git status`, `git diff HEAD` und alle unversionierten
Dateien vollständig (`SchedulingConfiguration`, `job/RfidTagAssignmentCancelExpiredJob`, `use_case/
RfidTagAssignmentCancelExpired`, `V10__…sql`, `job/RfidTagAssignmentCancelExpiredJobTest`), dazu ganz
`RfidTagAssignment`, `RfidTagAssignmentService`, `RfidTagAssignmentServiceTest`, `SchaffbarFixture`, `ta13_…`,
`DependencyArchitectureTest`, `ArchitectureSupport`; dann die Regeln – `CLAUDE.md`, `schaffbar-backend/CLAUDE.md`,
Skills `aggregate` („Where a rule lives“, „How a check is written“, „Aggregate root“, „Repository“, „Service“),
`backend-testing` und `use-case` (geänderter Stand), `.claude/skills/business-rule/`, `docs/entscheidungen.md`
(Abschnitte); für die Frage „Portal unverändert?“ `user-detail.store.ts` (`pollRfidTagAssignment`),
`user-detail.component.ts`, `assign-rfid-tag-dialog.component.ts` (`step`), die Verwender von
`WAITING_FOR_ASSIGNMENT` im Portal; zuletzt die Abschnitte 2–4.

Tests nicht selbst laufen lassen. Geprüft statt dessen: `target/surefire-reports/` – 88 Klassen, 696 Tests, 0 Fehler,
0 übersprungen, darunter `RfidTagAssignmentCancelExpiredJobTest` und `ta13_…`; die Berichte (19:52:56–19:53:22) sind
jünger als die letzte geänderte Java-Datei (`RfidTagAssignmentService.java` 19:52:40, kompiliert 19:52:50) – die Zahl
in Abschnitt 2 stimmt mit dem Stand im Arbeitsbaum überein.

**Ohne Befund:** jede Zeile des Vertrags (TA-13 mit Text, Bedingung „strikt vor“, Lauf jede Minute fest im Code,
`requestedAt` + `V10` hinzufügen/füllen/`NOT NULL`, Stichtag einmal im Job berechnet und als `@NotNull Instant`
weitergereicht, derselbe Weg wie TA-10 mit `cancel()`, `delete`, Outbox und `RFID_TAG_ASSIGNMENT_CANCELLED`, Service-
Befehl/Use Case/Job/`SchedulingConfiguration` mit den entschiedenen Namen, Property mit Umgebungsvariable und `10m`,
`application-dev/-prod.yaml` unverändert, keine Exception, kein Code, keine API-, View-, Bruno- oder
`DeviceMessages`-Änderung); ArchUnit `jobsKnowOnlyUseCases` (gleiche Form wie die Controller-Regel, streng); README
(Attribut, Lifecycle, Commands, TA-13, Event-Zeile), DDD-Übersichten de/en, `docs/aufgaben.md` (Zeile gekürzt wie im
Umfang, Punkt 2 der Reihenfolge weg, Pipeline unverändert), `docs/entscheidungen.md` (TA-13 unter „Fehler und
Regeln“, „Jobs“ unter „Aufbau“). Entity-, Service-, Job- und Abnahmetest folgen dem geänderten Skill
`backend-testing`; die neuen Skill-Texte widersprechen dem Rest der Skills nicht.

**Portal:** Die Einschätzung „keine Änderung“ stimmt. Die Seite der Person lädt die Zuweisung alle 3 s, solange
`isWaitingForRfidTag` gilt (`user-detail.store.ts:149–155`, aufgerufen in `user-detail.component.ts:92`, unabhängig
vom Dialog); kommt `null` zurück, springt `step` auf `choose` (`assign-rfid-tag-dialog.component.ts:79–84`) und das
Abfragen endet; `cancelRfidTagAssignment` lädt im `onError` neu (`user-detail.store.ts:178–184`). Die API ändert sich
nicht (`RfidTagAssignmentViews`, `…ApiModel` unverändert); sonst lesen nur `users/rfid-tag-assignment.model.ts` und
`rfid-tags/rfid-tag.mapper.ts` den Status – das Banner der Seite RFID-Tags bleibt bis zum Neuladen, wie im Vertrag
hingenommen.

**Befunde: 1 × muss, 3 × sollte.**

1. **muss** – `schaffbar-backend/core-pos/lombok.config:5–6` (und was darauf baut: `schaffbar-backend/CLAUDE.md:136–138`,
   Skill `use-case` `SKILL.md:184–185` und Checkliste, `docs/entscheidungen.md:56–57`). Verstößt gegen den Vertrag:
   `lombok.config` steht nicht im „Umfang“, Piotr hat es nicht entschieden, und es steht trotzdem als Entscheidung vom
   28.11.2026 in `entscheidungen.md`. Dazu technisch schwächer, als die Texte sagen: Lombok _kopiert_ `@Value` an den
   Konstruktorparameter, auf dem Feld bleibt es (`javap` der Job-Klasse); Spring 6.2.15
   (`AutowiredAnnotationBeanPostProcessor`, Zeile 576 überspringt nur `static`, Zeile 770–771 `field.set`) injiziert
   das Feld nach dem Konstruktor deshalb ein zweites Mal per Reflection – in ein `final`-Feld. Unter Java 25 läuft das,
   nach meinem Stand warnt das JDK ab 26 (JEP 500) bei so einer Änderung eines `final`-Felds und sperrt sie später.
   Zu ändern: Piotr entscheidet, ob `lombok.config` bleibt; sonst zurücknehmen und die Property so binden, dass das
   `final`-Feld nur im Konstruktor gesetzt wird (z. B. eigener Konstruktor mit `@Value` am Parameter), und die drei
   Texte angleichen.
   Stand: behoben (Rolle Backend, erneut aufgerufen, 28.11.2026 – „Nachbesserung nach dem Review“ in Abschnitt 2).
   Entscheidung Piotr (im Chat, 28.11.2026): `lombok.config` zurücknehmen; die Frist kommt aus einem Record mit
   `@ConfigurationProperties("application.rfid-tag-assignment")` (Feld `Duration waitingTimeout`), den der Job wie jede
   Abhängigkeit über `@RequiredArgsConstructor` als `private final`-Feld bekommt – kein `@Value` im Job, kein eigener
   Konstruktor. Property und Umgebungsvariable bleiben wie im Vertrag. `schaffbar-backend/CLAUDE.md`, Skill `use-case`
   (und `backend-testing`, falls der Job-Test davon abhängt) und der Eintrag in `docs/entscheidungen.md` beschreiben
   dann dieses Muster für eine Property eines Jobs, mit dieser Entscheidung als Quelle.
2. **sollte** – `domain/rfid_tag_assignment/RfidTagAssignment.java:129`: der Kommentar der Absicherung in `cancel()`
   nennt nur „(TA-10)“, gefunden wird die wartende Anfrage jetzt auch von `cancelExpiredRfidTagAssignment` (TA-13).
   Skill `aggregate`, „How a check is written“ (der Kommentar sagt, wer sie gefunden hat) und Checkliste („a guard
   against a bug says who checks before“). Zu ändern: TA-13 im Kommentar ergänzen.
   Stand: behoben (Rolle Backend, erneut aufgerufen, 28.11.2026 – „Nachbesserung nach dem Review“ in Abschnitt 2).
3. **sollte** – `integration/RfidTagAssignmentAcceptanceTest.java:244`: `// then – an assigned tag is not touched`
   steht über drei Erwartungen, von denen die ersten beiden (Zeile 245–246: Anfrage weg, keine Historie) der Abbruch
   selbst sind – der Kommentar sagt etwas Falsches über den Schritt. Skill `backend-testing`, „Structure of a test“ /
   „Acceptance test“ (ein Kommentar nur für das, was der Code nicht sagt). Zu ändern: den Kommentar an Zeile 247
   (`expectRfidTagAssigned(customerWithTag, …)`) setzen.
   Stand: behoben (Rolle Backend, erneut aufgerufen, 28.11.2026 – „Nachbesserung nach dem Review“ in Abschnitt 2).
4. **sollte** – Abschnitt 2, „Vertrag: wie in der Spec“: Die Zeile „Tests“ des Vertrags verlangt im Service-Test auch
   „eine zugewiesene wird nicht angefasst“; `RfidTagAssignmentServiceTest.java:276–319` hat keinen solchen Test, er
   steht nur im Abnahmetest (Zeile 247). Die Ebene ist nach Skill `backend-testing` richtig (der Mock des Repositorys
   kann den Statusfilter nicht sehen) – es fehlt kein Test, aber die Abweichung vom Vertrag ist im Bericht nicht als
   solche genannt. Zu ändern: im Bericht die Abweichung mit Grund nennen.
   Stand: behoben (Rolle Backend, erneut aufgerufen, 28.11.2026 – „Nachbesserung nach dem Review“ in Abschnitt 2).

**Nach dem Review, Entscheidung Piotr (im Chat, 28.11.2026):** Der Auslöser von TA-13 im Abnahmetest liegt nicht in
der `SchaffbarFixture`, sondern im Test – `RfidTagAssignmentAcceptanceTest` bekommt `RfidTagAssignmentCancelExpired`
als zweites `@Autowired`-Feld und ruft `process(…)` direkt auf. Nur ein Test löst einen Job aus; die Fixture bleibt
ohne Ausnahme „nur API“. `SchaffbarFixture` ist wieder auf dem Stand von `HEAD`, Skill `backend-testing` angepasst
(„Which tests a change needs“, „The fixture“, „Acceptance test“, Checkliste). Umgesetzt von der Hauptsitzung.

**Danach, Entscheidung Piotr (im Chat, 28.11.2026):** Die Vorgabe der Frist ist 3 min statt 10 min
(`${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:3m}`) – eine Anfrage endet 3–4 min nach dem Anfragen. Geändert in
`application.yaml`, README des Aggregats (TA-13), Skill `use-case` (Beispiel), `docs/entscheidungen.md` und als
Testwert im Job-Test. Umgesetzt von der Hauptsitzung.

**Nicht geprüft:** dass `jobsKnowOnlyUseCases` gegen einen absichtlichen Verstoß einmal rot war (Behauptung in
Abschnitt 2, nicht nachgestellt); die doppelte Injektion aus Befund 1 ist aus dem Quelltext von Spring und dem
Bytecode abgeleitet, nicht in einem Lauf beobachtet; die Daten auf dem Server (`updated_at IS NULL` vor `V10`).
