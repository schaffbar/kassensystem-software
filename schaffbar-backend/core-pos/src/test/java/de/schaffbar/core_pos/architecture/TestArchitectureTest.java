package de.schaffbar.core_pos.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static de.schaffbar.core_pos.architecture.ArchitectureSupport.ROOT;

import java.util.Set;

import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.JavaCall;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.mockito.BDDMockito;
import org.mockito.Mockito;

// rules for the test code itself – skill backend-testing
@AnalyzeClasses(packages = ROOT, importOptions = ImportOption.OnlyIncludeTests.class)
class TestArchitectureTest {

    private static final Set<String> STUBBING_METHODS = Set.of( //
            "when", "doThrow", "doReturn", "doAnswer", "doNothing", "doCallRealMethod", //
            "given", "willThrow", "willReturn", "willAnswer", "willDoNothing", "willCallRealMethod");

    @ArchTest
    static final ArchRule testsStubInGivenMethods = noClasses() //
            .should().callMethodWhere(DescribedPredicate.describe("a Mockito stub (when, doThrow, …) outside a given… method",
                    TestArchitectureTest::isStubOutsideAGivenMethod)) //
            .because("a stub sets up a state and is a given… method named after it – not in the test, not in a shared "
                    + "@BeforeEach, not in another helper (Mockito runs strict)");

    // the classes by name, not as class literals: this class is analysed too
    @ArchTest
    static final ArchRule httpIsTestedWithMockMvcTester = noClasses() //
            .should().dependOnClassesThat().haveFullyQualifiedName("org.springframework.test.web.servlet.ResultActions") //
            .orShould().dependOnClassesThat().haveFullyQualifiedName("org.springframework.test.web.servlet.result.MockMvcResultMatchers") //
            .orShould().dependOnClassesThat().haveFullyQualifiedName("org.springframework.test.web.servlet.request.MockMvcRequestBuilders") //
            .orShould().dependOnClassesThat().resideInAPackage("org.hamcrest..") //
            .because("HTTP is tested in one style – MockMvcTester with AssertJ like every other test (issue #43): requests return an "
                    + "MvcTestResult, checked with assertThat(result), not ResultActions with the Hamcrest matchers of MockMvc");

    // ------------------------------------------------------------------------
    // helper

    private static boolean isStubOutsideAGivenMethod(JavaCall<?> call) {
        boolean mockitoStub = (call.getTargetOwner().isEquivalentTo(Mockito.class) || call.getTargetOwner().isEquivalentTo(BDDMockito.class))
                && STUBBING_METHODS.contains(call.getName());

        return mockitoStub && !call.getOrigin().getName().startsWith("given");
    }

}
