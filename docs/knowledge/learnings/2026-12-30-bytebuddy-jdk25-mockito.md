tags: [testing, jdk, mockito, infra]
Boot 3.4.1's managed byte-buddy 1.15.11 can't instrument on a JDK 25 runtime: 76 Mockito errors "Could not modify all classes".
Fix: Java 21 target (`java.version` + `maven.compiler.release` 21, like PaddleUp; Docker is temurin:21) and pin `byte-buddy.version` 1.17.8 in api/pom.xml.
After changing the release level run `./mvnw clean test` once; stale classes give "Unable to create test class".
Drop the pin once Boot is on 3.5+.
