package de.schaffbar.core_pos.architecture;

import static com.tngtech.archunit.base.DescribedPredicate.and;
import static com.tngtech.archunit.base.DescribedPredicate.not;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage;
import static com.tngtech.archunit.core.domain.properties.CanBeAnnotated.Predicates.metaAnnotatedWith;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.DOMAIN;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.DOMAIN_SERVICE;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.JOB;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.READ_FACADE;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.REST_CLIENT;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.ROOT;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.USE_CASE;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.WEB;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.WEB_OUTSIDE_AGGREGATES;

import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.RestController;

import de.schaffbar.core_pos.shared.event.outbox.OutboxEventRepository;
import de.schaffbar.core_pos.shared.event.outbox.OutboxEventStore;

@AnalyzeClasses(packages = ROOT, importOptions = ImportOption.DoNotIncludeTests.class)
class DependencyArchitectureTest {

    // ------------------------------------------------------------------------
    // aggregates

    @ArchTest
    static final ArchRule servicesDoNotCallEachOther = noClasses() //
            .that(DOMAIN_SERVICE) //
            .should().dependOnClassesThat(DOMAIN_SERVICE) //
            .because("an aggregate changes only itself – everything with a second aggregate is a use case");

    @ArchTest
    static final ArchRule domainDoesNotUseUseCases = noClasses() //
            .that().resideInAPackage(DOMAIN) //
            .and().resideOutsideOfPackage(WEB) //
            .should().dependOnClassesThat().resideInAnyPackage(USE_CASE, READ_FACADE) //
            .because("use cases and read facades use the aggregates, not the other way round");

    @ArchTest
    static final ArchRule domainDoesNotKnowTheApi = noClasses() //
            .that().resideInAPackage(DOMAIN) //
            .and().resideOutsideOfPackage(WEB) //
            .should().dependOnClassesThat().resideInAnyPackage(WEB, WEB_OUTSIDE_AGGREGATES) //
            .because("the API models are a contract with the portal, the domain must not depend on it");

    // ------------------------------------------------------------------------
    // controllers

    @ArchTest
    static final ArchRule controllersLiveInAWebPackage = classes() //
            .that().areAnnotatedWith(RestController.class) //
            .should().resideInAnyPackage(WEB, WEB_OUTSIDE_AGGREGATES) //
            .because("a controller belongs to its aggregate (domain.<aggregate>.web) or to an object without one (web.<object>)");

    @ArchTest
    static final ArchRule controllersKnowOnlyUseCasesAndReadFacades = noClasses() //
            .that().areAnnotatedWith(RestController.class) //
            .should().dependOnClassesThat(and( //
                    metaAnnotatedWith(Component.class).forSubtype(), //
                    // @RestController itself is meta-annotated with @Component
                    DescribedPredicate.<JavaClass>describe("no annotation", javaClass -> !javaClass.isAnnotation()), //
                    not(resideInAnyPackage(USE_CASE, READ_FACADE))).as("are beans other than use cases and read facades")) //
            .because("changes go through use cases, queries through the controller's read facade");

    // ------------------------------------------------------------------------
    // jobs

    // its properties are allowed: a @ConfigurationProperties record (RfidTagAssignmentProperties) is no @Component
    @ArchTest
    static final ArchRule jobsKnowOnlyUseCases = noClasses() //
            .that().resideInAPackage(JOB) //
            .should().dependOnClassesThat(and( //
                    metaAnnotatedWith(Component.class).forSubtype(), //
                    DescribedPredicate.<JavaClass>describe("no annotation", javaClass -> !javaClass.isAnnotation()), //
                    not(resideInAnyPackage(USE_CASE))).as("are beans other than use cases")) //
            .because("a job starts a change on a schedule, like a controller on a request – through a use case");

    // ------------------------------------------------------------------------
    // rest clients

    // also keeps the domain, the services, the controllers and the jobs away from the clients
    @ArchTest
    static final ArchRule restClientsAreUsedOnlyByReadFacadesAndUseCases = classes() //
            .that().resideInAPackage(REST_CLIENT) //
            .should().onlyHaveDependentClassesThat().resideInAnyPackage(REST_CLIENT, READ_FACADE, USE_CASE) //
            .because("a call to a device is a query or a change of the application, never part of an aggregate (ADR 0011)");

    @ArchTest
    static final ArchRule restClientsKnowNoServicesUseCasesReadFacadesOrRepositories = noClasses() //
            .that().resideInAPackage(REST_CLIENT) //
            .should().dependOnClassesThat(DOMAIN_SERVICE) //
            .orShould().dependOnClassesThat().resideInAnyPackage(USE_CASE, READ_FACADE) //
            .orShould().dependOnClassesThat().haveSimpleNameEndingWith("Repository") //
            .because("a client only talks to its device – what the answer means is decided by the read facade or use case that calls it");

    // ------------------------------------------------------------------------
    // events

    @ArchTest
    static final ArchRule onlyTheOutboxEventStoreSavesOutboxEvents = noClasses() //
            .that().doNotHaveFullyQualifiedName(OutboxEventStore.class.getName()) //
            .should().dependOnClassesThat().areAssignableTo(OutboxEventRepository.class) //
            .because("events are saved in the transaction of the aggregate change (OutboxEventStore)");

    // ------------------------------------------------------------------------
    // shared

    @ArchTest
    static final ArchRule sharedDoesNotDependOnFeatures = noClasses() //
            .that().resideInAPackage("..shared..") //
            // the event payloads carry the enums and value objects of their aggregate
            .and().resideOutsideOfPackage("..shared.event.payload..") //
            .should().dependOnClassesThat().resideInAnyPackage(DOMAIN, USE_CASE, READ_FACADE, REST_CLIENT, WEB_OUTSIDE_AGGREGATES) //
            .because("shared is used by everyone and knows no feature");

}
