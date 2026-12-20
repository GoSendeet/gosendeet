describe("login flow", () => {
  it("signs a user in with email and password", () => {
    const dummyEmail = "dummy@example.com";
    const dummyPassword = "secret123";
    const dummyUser = {
      id: "a3e2d97d-0ec4-4eb9-9db6-3cb1a8c4dc20",
      username: "Dummy User",
      email: dummyEmail,
      role: "user",
      profilePicture: "https://example.com/avatar.png",
    };

    cy.intercept("POST", "**/auth/login", (req) => {
      expect(req.body).to.deep.equal({
        email: dummyEmail,
        password: dummyPassword,
      });

      req.reply({
        statusCode: 200,
        body: {
          data: {
            token: "simulated-jwt-token",
            user: dummyUser,
          },
        },
      });
    }).as("loginRequest");

    cy.visit("/signin");

    cy.get('input[placeholder="Enter your email address"]').type(dummyEmail);
    cy.get('input[type="password"]').type(dummyPassword);
    cy.get("form").contains("button", "Login").click();

    cy.wait("@loginRequest");
    cy.location("pathname").should("eq", "/dashboard");
    cy.window().then((win) => {
      expect(win.sessionStorage.getItem("authSession")).to.equal("true");
      expect(win.sessionStorage.getItem("authToken")).to.equal(null);
      expect(win.sessionStorage.getItem("userId")).to.equal(dummyUser.id);
      expect(win.sessionStorage.getItem("role")).to.equal(dummyUser.role);
      expect(win.sessionStorage.getItem("profileImage")).to.equal(dummyUser.profilePicture);
    });
  });
});
